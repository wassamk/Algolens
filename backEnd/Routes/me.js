import express from 'express';
import { db } from '../models/index.ts';
import { requireAuth } from '../middleware/auth.js';
import {
    checkPassword, hashPassword, validatePassword, validateFullName, publicUser,
    revokeAllRefreshTokens, clearRefreshCookie,
} from '../lib/auth.js';
import { badRequest, forbidden } from '../lib/http.js';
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

// UAM-10: change password after re-entering the current one.
router.put('/password', async (req, res) => {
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

// UAM-11: delete own account after re-entering the password.
router.delete('/', async (req, res) => {
    if (req.user.role === 'ADMIN') throw forbidden('Administrator accounts cannot be self-deleted');
    const password = req.body?.password;
    if (typeof password !== 'string' || !(await checkPassword(password, req.user.password_hash))) {
        throw badRequest('Password is incorrect', { password: 'Incorrect password' });
    }
    await deleteUserData(req.user._id);
    clearRefreshCookie(res);
    res.status(204).end();
});

export default router;
