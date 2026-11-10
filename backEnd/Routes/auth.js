import express from 'express';
import { db } from '../models/index.ts';
import {
    hashPassword, checkPassword, signAccessToken, issueToken, consumeToken, hashToken,
    revokeAllRefreshTokens, setRefreshCookie, clearRefreshCookie, validatePassword, validateFullName,
    normalizeEmail, isEmail, publicUser, REFRESH_COOKIE, REFRESH_TTL_MS, VERIFY_TTL_MS, RESET_TTL_MS,
    MAX_FAILED_LOGINS, LOCK_MS,
} from '../lib/auth.js';
import { sendVerificationEmail, sendPasswordResetEmail } from '../lib/mailer.js';
import { HttpError, badRequest, unauthorized, forbidden, conflict } from '../lib/http.js';
import { credentialLimiter, resetRequestLimiter } from '../middleware/security.js';

const router = express.Router();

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

    setRefreshCookie(res, await issueToken(user._id, 'REFRESH', REFRESH_TTL_MS));
    res.json({ access_token: signAccessToken(user), user: publicUser(user) });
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
    setRefreshCookie(res, await issueToken(user._id, 'REFRESH', REFRESH_TTL_MS));
    res.json({ access_token: signAccessToken(user), user: publicUser(user) });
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
