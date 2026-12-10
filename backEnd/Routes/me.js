import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
    checkPassword, validateFullName, publicUser, signInMethods, credentialAccount,
    issueCodeChallenge, verifyCodeChallenge,
} from '../lib/auth.js';
import { SESSION_COOKIE } from '../lib/betterAuth.js';
import { sendCodeEmail } from '../lib/mailer.js';
import { HttpError, badRequest, forbidden } from '../lib/http.js';
import { deleteUserData } from '../lib/users.js';
import activityRouter from './activity.js';

// Sign-in, sign-out, password change (POST /auth/change-password) and resets are Better Auth's
// (lib/betterAuth.js); this router is the signed-in user's profile and account.
const router = express.Router();
router.use(requireAuth);

// /me/bookmarks, /me/feedback, /me/runs, /me/exports, /me/datasets
router.use(activityRouter);

const withMethods = async (user) => publicUser(user, (await signInMethods([user._id])).get(String(user._id)));

router.get('/', async (req, res) => {
    res.json({ user: await withMethods(req.user) });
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
    req.user.updated_at = new Date();
    const [, methods] = await Promise.all([req.user.save(), signInMethods([req.user._id])]);
    res.json({ user: publicUser(req.user, methods.get(String(req.user._id))) });
});

// UAM-11 for accounts without a password (Google-only): e-mail a code to confirm deletion.
router.post('/delete-code', async (req, res) => {
    if (req.user.role === 'ADMIN') throw forbidden('Administrator accounts cannot be self-deleted');
    const { challenge, code } = await issueCodeChallenge(req.user._id, 'DELETE');
    try {
        await sendCodeEmail(req.user, code, 'DELETE');
    } catch (err) {
        console.error(`[mail] ${err.message}`);
        throw new HttpError(503, 'MAIL_FAILED', 'We could not send the e-mail right now. Please try again in a few minutes.');
    }
    res.json({ challenge_token: challenge, message: 'We e-mailed you a 6-digit code.' });
});

// UAM-11: delete own account after re-entering the password, or with an e-mailed code
// (challenge_token + code from POST /me/delete-code) when the account has no password.
router.delete('/', async (req, res) => {
    if (req.user.role === 'ADMIN') throw forbidden('Administrator accounts cannot be self-deleted');
    const account = await credentialAccount(req.user._id);
    if (account?.password) {
        if (!(await checkPassword(req.body?.password, account.password))) {
            throw badRequest('Password is incorrect', { password: 'Incorrect password' });
        }
    } else if (!(await verifyCodeChallenge(req.user._id, 'DELETE', req.body?.challenge_token, req.body?.code))) {
        throw new HttpError(400, 'INVALID_CODE', 'That code is wrong or has expired.', { code: 'Wrong or expired code' });
    }
    await deleteUserData(req.user._id);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.status(204).end();
});

export default router;
