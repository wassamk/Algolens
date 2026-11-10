import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { db } from '../models/index.ts';

export const BCRYPT_COST = 12;                       // SEC-1: >= 10
export const ACCESS_TTL = '15m';                     // UAM-6
export const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;    // UAM-4
export const RESET_TTL_MS = 30 * 60 * 1000;          // UAM-8
export const MAX_FAILED_LOGINS = 5;                  // UAM-7
export const LOCK_MS = 15 * 60 * 1000;
export const REFRESH_COOKIE = 'refresh_token';

function jwtSecret() {
    const s = process.env.JWT_SECRET;
    if (!s) throw new Error('JWT_SECRET is not defined');
    return s;
}

export const hashPassword = (pw) => bcrypt.hash(pw, BCRYPT_COST);
export const checkPassword = (pw, hash) => bcrypt.compare(pw, hash);

export const signAccessToken = (user) =>
    jwt.sign({ sub: String(user._id), role: user.role }, jwtSecret(), { expiresIn: ACCESS_TTL });

export const verifyAccessToken = (token) => jwt.verify(token, jwtSecret());

// SEC-9: 256 bits of randomness; only the SHA-256 hash is stored (SEC-3).
export const randomToken = () => crypto.randomBytes(32).toString('base64url');
export const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

export async function issueToken(userId, type, ttlMs) {
    const raw = randomToken();
    await db.AuthToken.create({
        user_id: userId,
        token_hash: hashToken(raw),
        type,
        expires_at: new Date(Date.now() + ttlMs),
    });
    return raw;
}

// Marks a one-time token used and returns it, or null if missing/expired/used.
export async function consumeToken(raw, type) {
    if (typeof raw !== 'string' || !raw) return null;
    return db.AuthToken.findOneAndUpdate(
        { token_hash: hashToken(raw), type, used_at: null, expires_at: { $gt: new Date() } },
        { used_at: new Date() },
        { new: true }
    );
}

export const revokeAllRefreshTokens = (userId) =>
    db.AuthToken.updateMany({ user_id: userId, type: 'REFRESH', used_at: null }, { used_at: new Date() });

export function setRefreshCookie(res, raw) {
    res.cookie(REFRESH_COOKIE, raw, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: REFRESH_TTL_MS,
        path: '/api/v1/auth',
    });
}

export const clearRefreshCookie = (res) => res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });

// UAM-1 / UAM-2
export function validatePassword(pw) {
    if (typeof pw !== 'string' || pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
        return 'Password must be at least 8 characters and contain a letter and a digit';
    }
    return null;
}

export function validateFullName(name) {
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
        return 'Full name must be 2–100 characters';
    }
    return null;
}

export const normalizeEmail = (e) => (typeof e === 'string' ? e.trim().toLowerCase() : '');
export const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export function publicUser(u) {
    return {
        id: u._id,
        full_name: u.full_name,
        email: u.email,
        role: u.role,
        is_verified: u.is_verified,
        status: u.status,
        theme: u.theme,
        animation_speed: u.animation_speed,
        created_at: u.created_at,
    };
}
