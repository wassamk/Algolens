import express from 'express';
import { db } from '../models/index.ts';
import {
    hashPassword, checkPassword, issueToken, consumeToken, hashToken,
    revokeAllRefreshTokens, setRefreshCookie, clearRefreshCookie, validatePassword, validateFullName,
    normalizeEmail, isEmail, publicUser, startSession, issueCodeChallenge, findOpenChallenge,
    verifyCodeChallenge, REFRESH_COOKIE, REFRESH_TTL_MS, VERIFY_TTL_MS, RESET_TTL_MS,
    MAX_FAILED_LOGINS, LOCK_MS,
} from '../lib/auth.js';
import { sendVerificationEmail, sendPasswordResetEmail, sendCodeEmail } from '../lib/mailer.js';
import { googleConfigured, newAuthRequest, exchangeCode } from '../lib/google.js';
import { HttpError, badRequest, unauthorized, forbidden, conflict } from '../lib/http.js';
import { credentialLimiter, resetRequestLimiter } from '../middleware/security.js';

const router = express.Router();
const APP_URL = process.env.APP_URL || 'http://localhost:5173';

const isLocked = (user) => Boolean(user.locked_until && user.locked_until > new Date());

// Second step of the login when two-step login is on: e-mail a code instead of starting the session.
async function startTwoFactor(user) {
    const { challenge, code } = await issueCodeChallenge(user._id, 'LOGIN');
    await sendCodeEmail(user, code, 'LOGIN');
    return challenge;
}

// UAM-1..4: register a learner and send a verification link.
router.post('/register', async (req, res) => {
    const { full_name, password } = req.body ?? {};
    const email = normalizeEmail(req.body?.email);
    const fields = {};
    const nameErr = validateFullName(full_name);
    if (nameErr) fields.full_name = nameErr;
    if (!isEmail(email)) fields.email = 'Enter a valid e-mail address';
    const pwErr = validatePassword(password);
    if (pwErr) fields.password = pwErr;
    if (Object.keys(fields).length) throw badRequest('Invalid registration details', fields);

    if (await db.User.exists({ email })) {
        throw new HttpError(409, 'EMAIL_TAKEN', 'An account with this e-mail already exists.', { email: 'Already registered' });
    }

    const user = await db.User.create({
        full_name: full_name.trim(),
        email,
        password_hash: await hashPassword(password),
        role: 'LEARNER',       // BR-4: no public sign-up for administrators
        is_verified: false,
        status: 'ACTIVE',
        created_at: new Date(),
    });
    const token = await issueToken(user._id, 'VERIFY', VERIFY_TTL_MS);
    await sendVerificationEmail(user, token);
    res.status(201).json({ user: publicUser(user), message: 'Check your e-mail to verify your account.' });
});

router.post('/verify-email', async (req, res) => {
    const record = await consumeToken(req.body?.token, 'VERIFY');
    if (!record) throw badRequest('This verification link is invalid or has expired', { token: 'Invalid or expired' });
    await db.User.updateOne({ _id: record.user_id }, { is_verified: true });
    res.json({ message: 'E-mail verified. You can now log in.' });
});

// UAM-4: request a new link. Neutral response so e-mail existence isn't revealed.
router.post('/resend-verification', async (req, res) => {
    const user = await db.User.findOne({ email: normalizeEmail(req.body?.email) });
    if (user && !user.is_verified) {
        await db.AuthToken.updateMany({ user_id: user._id, type: 'VERIFY', used_at: null }, { used_at: new Date() });
        await sendVerificationEmail(user, await issueToken(user._id, 'VERIFY', VERIFY_TTL_MS));
    }
    res.json({ message: 'If that account exists and is unverified, a new link has been sent.' });
});

// UAM-6, UAM-7
router.post('/login', credentialLimiter, async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (!email || typeof password !== 'string') throw badRequest('E-mail and password are required');

    const user = await db.User.findOne({ email });
    if (!user) throw unauthorized('Invalid e-mail or password');

    if (user.locked_until && user.locked_until > new Date()) {
        throw new HttpError(423, 'ACCOUNT_LOCKED', `Too many failed attempts. Try again after ${user.locked_until.toISOString()}.`);
    }
    if (user.status === 'SUSPENDED') throw forbidden('Account is suspended');

    if (!(await checkPassword(password, user.password_hash))) {
        const attempts = (user.failed_login_attempts ?? 0) + 1;
        if (attempts >= MAX_FAILED_LOGINS) {
            user.failed_login_attempts = 0;
            user.locked_until = new Date(Date.now() + LOCK_MS);
            await user.save();
            throw new HttpError(423, 'ACCOUNT_LOCKED', 'Too many failed attempts. Your account is locked for 15 minutes.');
        }
        user.failed_login_attempts = attempts;
        await user.save();
        throw unauthorized('Invalid e-mail or password');
    }

    user.failed_login_attempts = 0;
    user.locked_until = undefined;
    await user.save();

    if (user.two_factor_enabled) {
        return res.json({
            two_factor_required: true,
            challenge_token: await startTwoFactor(user),
            message: 'We e-mailed you a 6-digit code.',
        });
    }
    res.json(await startSession(res, user));
});

// Two-step login: exchange the challenge token + e-mailed code for a session.
// Wrong codes are 401, so credentialLimiter counts them on top of the per-challenge limit.
router.post('/2fa/verify', credentialLimiter, async (req, res) => {
    const record = await verifyCodeChallenge(req.body?.challenge_token, req.body?.code, 'LOGIN');
    if (!record) {
        throw new HttpError(401, 'INVALID_CODE', 'That code is wrong or has expired.', { code: 'Wrong or expired code' });
    }
    const user = await db.User.findById(record.user_id);
    if (!user) throw unauthorized('Account no longer exists');
    if (user.status === 'SUSPENDED') throw forbidden('Account is suspended');
    if (isLocked(user)) throw new HttpError(423, 'ACCOUNT_LOCKED', 'Your account is temporarily locked.');
    res.json(await startSession(res, user));
});

// Sends a fresh code for an open login challenge; the old code stops working.
router.post('/2fa/resend', resetRequestLimiter, async (req, res) => {
    const record = await findOpenChallenge(req.body?.challenge_token, 'LOGIN');
    if (!record) throw unauthorized('This login attempt has expired. Please log in again.');
    const user = await db.User.findById(record.user_id);
    if (!user || user.status === 'SUSPENDED') throw unauthorized('This login attempt has expired. Please log in again.');
    res.json({ challenge_token: await startTwoFactor(user), message: 'We e-mailed you a new code.' });
});

/* ---------- Sign in with Google ---------- */

// The browser leaves for Google and comes back to /google/callback, so these routes answer with
// redirects, not JSON. state + PKCE verifier wait in a short-lived cookie; SameSite=Lax because the
// callback is a cross-site top-level navigation from accounts.google.com.
const GOOGLE_COOKIE = 'google_oauth';
const GOOGLE_COOKIE_OPTS = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth/google',
};

const backToLogin = (res, error) => res.redirect(`${APP_URL}/login?error=${encodeURIComponent(error)}`);

router.get('/google', (req, res) => {
    if (!googleConfigured()) return backToLogin(res, 'google_unavailable');
    const { url, state, verifier } = newAuthRequest();
    res.cookie(GOOGLE_COOKIE, `${state}.${verifier}`, { ...GOOGLE_COOKIE_OPTS, maxAge: 10 * 60 * 1000 });
    res.redirect(url);
});

// Finds the account for a Google identity, linking or creating it.
async function userForGoogle(claims) {
    const byGoogle = await db.User.findOne({ google_id: claims.sub });
    if (byGoogle) return byGoogle;

    const email = normalizeEmail(claims.email);
    // Google may send email_verified as a string.
    const emailVerified = claims.email_verified === true || claims.email_verified === 'true';
    if (!isEmail(email) || !emailVerified) return { error: 'google_unverified' };

    const existing = await db.User.findOne({ email });
    if (existing) {
        if (existing.google_id) return { error: 'google_conflict' };   // linked to another Google account
        if (!existing.is_verified) {
            // Nobody proved they own this address before, so a password set by someone else must not
            // survive the link (pre-registration account takeover). The owner can set one via reset.
            existing.password_hash = undefined;
            await revokeAllRefreshTokens(existing._id);
        }
        existing.google_id = claims.sub;
        existing.is_verified = true;    // Google verified the address
        await existing.save();
        return existing;
    }

    let full_name = typeof claims.name === 'string' ? claims.name.trim().slice(0, 100) : '';
    if (validateFullName(full_name)) full_name = email.split('@')[0].slice(0, 100).padEnd(2, '_');
    return db.User.create({
        full_name,
        email,
        google_id: claims.sub,
        role: 'LEARNER',       // BR-4: Google sign-up never creates administrators
        is_verified: true,
        status: 'ACTIVE',
        created_at: new Date(),
    });
}

router.get('/google/callback', async (req, res) => {
    const [state, verifier] = String(req.cookies?.[GOOGLE_COOKIE] ?? '').split('.');
    res.clearCookie(GOOGLE_COOKIE, GOOGLE_COOKIE_OPTS);

    if (typeof req.query.error === 'string') return backToLogin(res, 'google_cancelled');
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!state || !verifier || !code || req.query.state !== state) return backToLogin(res, 'google');

    let user;
    try {
        const claims = await exchangeCode(code, verifier);
        user = await userForGoogle(claims);
    } catch (err) {
        console.error(`[google] ${err.message}`);
        return backToLogin(res, 'google');
    }
    if (user.error) return backToLogin(res, user.error);
    if (user.status === 'SUSPENDED') return backToLogin(res, 'suspended');
    if (isLocked(user)) return backToLogin(res, 'locked');

    if (user.two_factor_enabled) {
        // Fragment, not query: it is never sent to a server or written to access logs.
        return res.redirect(`${APP_URL}/login#challenge=${encodeURIComponent(await startTwoFactor(user))}`);
    }
    // The page at /auth/callback picks the session up through /auth/refresh.
    setRefreshCookie(res, await issueToken(user._id, 'REFRESH', REFRESH_TTL_MS));
    res.redirect(`${APP_URL}/auth/callback`);
});

// Rotates the refresh token and returns a new access token.
router.post('/refresh', async (req, res) => {
    const record = await consumeToken(req.cookies?.[REFRESH_COOKIE], 'REFRESH');
    if (!record) {
        clearRefreshCookie(res);
        throw unauthorized('Session expired, please log in again');
    }
    const user = await db.User.findById(record.user_id);
    if (!user || user.status === 'SUSPENDED') {
        clearRefreshCookie(res);
        throw unauthorized('Session expired, please log in again');
    }
    res.json(await startSession(res, user));
});

// UAM-9: revoke the current refresh token.
router.post('/logout', async (req, res) => {
    const raw = req.cookies?.[REFRESH_COOKIE];
    if (typeof raw === 'string') {
        await db.AuthToken.updateOne({ token_hash: hashToken(raw), type: 'REFRESH' }, { used_at: new Date() });
    }
    clearRefreshCookie(res);
    res.status(204).end();
});

// UAM-8 / stimulus 4: same neutral message whether or not the account exists.
router.post('/forgot-password', resetRequestLimiter, async (req, res) => {
    const user = await db.User.findOne({ email: normalizeEmail(req.body?.email) });
    if (user && user.status === 'ACTIVE') {
        await sendPasswordResetEmail(user, await issueToken(user._id, 'RESET', RESET_TTL_MS));
    }
    res.json({ message: 'If an account exists for that e-mail, a reset link has been sent.' });
});

router.post('/reset-password', credentialLimiter, async (req, res) => {
    const pwErr = validatePassword(req.body?.password);
    if (pwErr) throw badRequest('Invalid password', { password: pwErr });
    const record = await consumeToken(req.body?.token, 'RESET');
    if (!record) throw badRequest('This reset link is invalid or has expired', { token: 'Invalid or expired' });
    const user = await db.User.findById(record.user_id);
    if (!user) throw conflict('Account no longer exists');
    user.password_hash = await hashPassword(req.body.password);
    user.failed_login_attempts = 0;
    user.locked_until = undefined;
    await user.save();
    await revokeAllRefreshTokens(user._id);     // UAM-8: revoke all sessions
    res.json({ message: 'Password updated. Please log in.' });
});

export default router;
