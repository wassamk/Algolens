import express from 'express';
import { db } from '../models/index.ts';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import {
    checkPassword, hashPassword, validatePassword, validateFullName, publicUser,
    revokeAllRefreshTokens, clearRefreshCookie, issueCodeChallenge, verifyCodeChallenge,
} from '../lib/auth.js';
import { sendCodeEmail } from '../lib/mailer.js';
import { HttpError, badRequest, forbidden, conflict } from '../lib/http.js';
import { deleteUserData } from '../lib/users.js';
import activityRouter from './activity.js';

const router = express.Router();
router.use(requireAuth);

// /me/bookmarks, /me/feedback, /me/runs, /me/exports, /me/datasets
router.use(activityRouter);

router.get('/', (req, res) => {
    res.json({ user: publicUser(req.user) });
});

// UAM-10: update profile.
router.patch('/', async (req, res) => {
    if (req.body?.full_name !== undefined) {
        const err = validateFullName(req.body.full_name);
        if (err) throw badRequest('Invalid profile', { full_name: err });
        req.user.full_name = req.body.full_name.trim();
    }
    if (req.body?.theme !== undefined) {
        if (!['LIGHT', 'DARK', 'SYSTEM'].includes(req.body.theme)) {
            throw badRequest('Invalid profile', { theme: 'One of LIGHT, DARK, SYSTEM' });
        }
        req.user.theme = req.body.theme;
    }
    if (req.body?.animation_speed !== undefined) {
        // VIS-4: 0.25x to 4x in at least six increments.
        if (![0.25, 0.5, 1, 1.5, 2, 4].includes(req.body.animation_speed)) {
            throw badRequest('Invalid profile', { animation_speed: 'One of 0.25, 0.5, 1, 1.5, 2, 4' });
        }
        req.user.animation_speed = req.body.animation_speed;
    }
    await req.user.save();
    res.json({ user: publicUser(req.user) });
});

// E-mails a confirmation code and returns the challenge the client sends back with it.
async function sendConfirmation(user, purpose) {
    const { challenge, code } = await issueCodeChallenge(user._id, purpose);
    await sendCodeEmail(user, code, purpose);
    return challenge;
}

// Checks a code e-mailed by sendConfirmation; it must belong to this user.
async function confirmCode(req, purpose) {
    const record = await verifyCodeChallenge(req.body?.challenge_token, req.body?.code, purpose);
    if (!record || String(record.user_id) !== String(req.user._id)) {
        throw new HttpError(400, 'INVALID_CODE', 'That code is wrong or has expired.', { code: 'Wrong or expired code' });
    }
}

/* ---------- Two-step login by e-mail code (SEC) ---------- */
// Turning it on or off is confirmed with a code sent to the account's e-mail, which also works
// for Google-only accounts that have no password. Only verified addresses can receive codes.

router.post('/2fa/enable', requireVerified, async (req, res) => {
    if (req.user.two_factor_enabled) throw conflict('Two-step login is already on');
    res.json({ challenge_token: await sendConfirmation(req.user, 'ENABLE'), message: 'We e-mailed you a 6-digit code.' });
});

router.post('/2fa/disable', async (req, res) => {
    if (!req.user.two_factor_enabled) throw conflict('Two-step login is already off');
    res.json({ challenge_token: await sendConfirmation(req.user, 'DISABLE'), message: 'We e-mailed you a 6-digit code.' });
});

// Completes whichever change is pending: ENABLE when it is off, DISABLE when it is on.
router.post('/2fa/confirm', async (req, res) => {
    const enabling = !req.user.two_factor_enabled;
    await confirmCode(req, enabling ? 'ENABLE' : 'DISABLE');
    req.user.two_factor_enabled = enabling;
    await req.user.save();
    res.json({ user: publicUser(req.user), message: enabling ? 'Two-step login is on.' : 'Two-step login is off.' });
});

// UAM-10: change password after re-entering the current one.
// Google-only accounts have no current password; they set one through "Forgot password".
router.put('/password', async (req, res) => {
    if (!req.user.password_hash) {
        throw badRequest('Your account has no password yet. Use "Forgot password" to set one.');
    }
    const { current_password, new_password } = req.body ?? {};
    if (typeof current_password !== 'string' || !(await checkPassword(current_password, req.user.password_hash))) {
        throw badRequest('Current password is incorrect', { current_password: 'Incorrect password' });
    }
    const err = validatePassword(new_password);
    if (err) throw badRequest('Invalid password', { new_password: err });
    req.user.password_hash = await hashPassword(new_password);
    await req.user.save();
    await revokeAllRefreshTokens(req.user._id);
    clearRefreshCookie(res);
    res.json({ message: 'Password changed. Please log in again.' });
});

// UAM-11 for accounts without a password (Google-only): e-mail a code to confirm deletion.
router.post('/delete-code', async (req, res) => {
    if (req.user.role === 'ADMIN') throw forbidden('Administrator accounts cannot be self-deleted');
    res.json({ challenge_token: await sendConfirmation(req.user, 'DELETE'), message: 'We e-mailed you a 6-digit code.' });
});

// UAM-11: delete own account after re-entering the password, or with an e-mailed code
// (challenge_token + code from POST /me/delete-code) when the account has no password.
router.delete('/', async (req, res) => {
    if (req.user.role === 'ADMIN') throw forbidden('Administrator accounts cannot be self-deleted');
    if (req.user.password_hash) {
        if (!(await checkPassword(req.body?.password, req.user.password_hash))) {
            throw badRequest('Password is incorrect', { password: 'Incorrect password' });
        }
    } else {
        await confirmCode(req, 'DELETE');
    }
    await deleteUserData(req.user._id);
    clearRefreshCookie(res);
    res.status(204).end();
});

export default router;
