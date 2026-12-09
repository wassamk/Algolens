import express from 'express';
import { db } from '../models/index.ts';
import {
    hashPassword, checkPassword, issueToken, consumeToken, hashToken,
    revokeAllRefreshTokens, endSession, clearRefreshCookie, validatePassword, validateFullName,
    normalizeEmail, isEmail, publicUser, startSession, issueCodeChallenge, findOpenChallenge,
    verifyCodeChallenge, REFRESH_COOKIE, VERIFY_TTL_MS, RESET_TTL_MS,
    MAX_FAILED_LOGINS, LOCK_MS,
} from '../lib/auth.js';
import { sendVerificationEmail, sendPasswordResetEmail, sendCodeEmail } from '../lib/mailer.js';
import { googleConfigured, newAuthRequest, exchangeCode } from '../lib/google.js';
import { HttpError, badRequest, unauthorized, forbidden, conflict } from '../lib/http.js';
import { credentialLimiter, resetRequestLimiter } from '../middleware/security.js';

const router = express.Router();
const APP_URL = process.env.APP_URL || 'http://localhost:5173';

const isLocked = (user) => Boolean(user.locked_until && user.locked_until > new Date());

// SEC: two-step login is mandatory. Every login (password or Google) e-mails a code instead of
// starting the session; POST /2fa/verify exchanges it for one.
async function startTwoFactor(user) {
    const { challenge, code } = await issueCodeChallenge(user._id, 'LOGIN');
    try {
        await sendCodeEmail(user, code, 'LOGIN');
    } catch (err) {
        throw mailFailed(err);
    }
    return challenge;
}

// The mail server refused or could not be reached: log the cause, tell the client plainly.
function mailFailed(err) {
    console.error(`[mail] ${err.message}`);
    return new HttpError(503, 'MAIL_FAILED', 'We could not send the e-mail right now. Please try again in a few minutes.');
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
    // UAM-3: an account is only kept if its verification e-mail went out. Otherwise it is removed,
    // so signing up again with the same address works instead of answering EMAIL_TAKEN.
    try {
        await sendVerificationEmail(user, await issueToken(user._id, 'VERIFY', VERIFY_TTL_MS));
    } catch (err) {
        await Promise.all([
            db.AuthToken.deleteMany({ user_id: user._id }),
            db.User.deleteOne({ _id: user._id }),
        ]);
        throw mailFailed(err);
    }
    res.status(201).json({ user: publicUser(user), message: 'Check your e-mail to verify your account.' });
});

router.post('/verify-email', async (req, res) => {
    const record = await consumeToken(req.body?.token, 'VERIFY');
    if (!record) throw badRequest('This verification link is invalid or has expired', { token: 'Invalid or expired' });
    const user = await db.User.findByIdAndUpdate(record.user_id, { is_verified: true }, { returnDocument: 'after' }).lean();
    // The e-mail lets the page tell when the browser is signed in to a different account.
    // Only someone holding the link (from that inbox) gets it.
    res.json({ message: 'E-mail verified. You can now log in.', email: user?.email ?? null });
});

// UAM-4: request a new link. Neutral response so e-mail existence isn't revealed.
router.post('/resend-verification', async (req, res) => {
    const user = await db.User.findOne({ email: normalizeEmail(req.body?.email) }).lean();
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

    res.json({
        two_factor_required: true,
        challenge_token: await startTwoFactor(user),
        message: 'We e-mailed you a 6-digit code.',
    });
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
    // UAM-3: the code only goes to the account's e-mail, so entering it proves the user owns the
    // address, just as the verification link does. The now redundant link is closed.
    if (!user.is_verified) {
        user.is_verified = true;
        await Promise.all([
            user.save(),
            db.AuthToken.updateMany({ user_id: user._id, type: 'VERIFY', used_at: null }, { used_at: new Date() }),
        ]);
    }
    res.json(await startSession(res, user));
});

// Sends a fresh code for an open login challenge; the old code stops working.
router.post('/2fa/resend', resetRequestLimiter, async (req, res) => {
    const record = await findOpenChallenge(req.body?.challenge_token, 'LOGIN');
    if (!record) throw unauthorized('This login attempt has expired. Please log in again.');
    const user = await db.User.findById(record.user_id).lean();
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

    // Two-step login applies to Google too. Fragment, not query: it is never sent to a server
    // or written to access logs.
    res.redirect(`${APP_URL}/login#challenge=${encodeURIComponent(await startTwoFactor(user))}`);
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
    // Same session, new refresh token. Rows from before sessions had ids start a new one.
    res.json(await startSession(res, user, record.session_id ?? undefined));
});

// UAM-9: end the current session. Every tab shares it (one refresh cookie), so all of them
// lose access: their access tokens are refused from the next request on.
router.post('/logout', async (req, res) => {
    const raw = req.cookies?.[REFRESH_COOKIE];
    if (typeof raw === 'string') {
        const record = await db.AuthToken.findOne({ token_hash: hashToken(raw), type: 'REFRESH' }, 'session_id').lean();
        if (record?.session_id) await endSession(record.session_id);
        else if (record) await db.AuthToken.deleteOne({ _id: record._id });
    }
    clearRefreshCookie(res);
    res.status(204).end();
});

// UAM-8 / stimulus 4: same neutral message whether or not the account exists.
router.post('/forgot-password', resetRequestLimiter, async (req, res) => {
    const user = await db.User.findOne({ email: normalizeEmail(req.body?.email) }).lean();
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
