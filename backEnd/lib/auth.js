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
export const TWO_FACTOR_TTL_MS = 10 * 60 * 1000;     // e-mailed codes are valid for 10 minutes
export const MAX_CODE_ATTEMPTS = 5;                  // then the challenge is burned

function jwtSecret() {
    const s = process.env.JWT_SECRET;
    if (!s) throw new Error('JWT_SECRET is not defined');
    return s;
}

export const hashPassword = (pw) => bcrypt.hash(pw, BCRYPT_COST);
// Google-only accounts have no password_hash: no password can match.
export const checkPassword = async (pw, hash) =>
    typeof pw === 'string' && typeof hash === 'string' && hash.length > 0 && bcrypt.compare(pw, hash);

// `sid` ties the access token to its sign-in session, so ending the session (logout, password
// change, suspension) also stops access tokens that have not expired yet (see isSessionActive).
export const signAccessToken = (user, sessionId) =>
    jwt.sign({ sub: String(user._id), role: user.role, sid: sessionId }, jwtSecret(), { expiresIn: ACCESS_TTL });

export const verifyAccessToken = (token) => jwt.verify(token, jwtSecret());

// SEC-9: 256 bits of randomness; only the SHA-256 hash is stored (SEC-3).
export const randomToken = () => crypto.randomBytes(32).toString('base64url');
export const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

export async function issueToken(userId, type, ttlMs, extra = {}) {
    const raw = randomToken();
    await db.AuthToken.create({
        user_id: userId,
        token_hash: hashToken(raw),
        type,
        expires_at: new Date(Date.now() + ttlMs),
        ...extra,
    });
    return raw;
}

// Marks a one-time token used and returns it, or null if missing/expired/used.
export async function consumeToken(raw, type) {
    if (typeof raw !== 'string' || !raw) return null;
    return db.AuthToken.findOneAndUpdate(
        { token_hash: hashToken(raw), type, used_at: null, expires_at: { $gt: new Date() } },
        { used_at: new Date() },
        { returnDocument: 'after' }
    ).lean();
}

/*
 * Sessions. A session lives as long as it has at least one unexpired REFRESH row: rotation
 * marks the old row used but keeps it, so there is no gap while a refresh is in flight.
 * Ending a session deletes its rows, which also ends every access token carrying its sid.
 */
export const isSessionActive = (sessionId, userId) =>
    typeof sessionId === 'string' && sessionId.length > 0 &&
    db.AuthToken.exists({ type: 'REFRESH', session_id: sessionId, user_id: userId, expires_at: { $gt: new Date() } })
        .then(Boolean);

export const endSession = (sessionId) => db.AuthToken.deleteMany({ type: 'REFRESH', session_id: sessionId });

// Ends every session of a user (password change or reset, suspension, Google linking).
export const revokeAllRefreshTokens = (userId) => db.AuthToken.deleteMany({ user_id: userId, type: 'REFRESH' });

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

// Starts a session, or continues one on refresh: rotating refresh cookie + short-lived access
// token (UAM-6). Shared by password login, Google sign-in, 2FA verification and refresh.
export async function startSession(res, user, sessionId = crypto.randomUUID()) {
    setRefreshCookie(res, await issueToken(user._id, 'REFRESH', REFRESH_TTL_MS, { session_id: sessionId }));
    return { access_token: signAccessToken(user, sessionId), user: publicUser(user) };
}

/* ---------- e-mailed 6-digit codes (two-factor login, enabling/disabling 2FA, deletion) ---------- */

// Keyed hash so a leaked database row doesn't let anyone brute-force the 10^6 codes offline.
const hashCode = (code) => crypto.createHmac('sha256', jwtSecret()).update(code).digest('hex');

// Creates a challenge for one purpose and returns the raw challenge token and the code to e-mail.
// Older open challenges of the same user and purpose are closed, so only the newest code works.
export async function issueCodeChallenge(userId, purpose) {
    await db.AuthToken.updateMany(
        { user_id: userId, type: 'TWO_FACTOR', purpose, used_at: null },
        { used_at: new Date() }
    );
    const challenge = randomToken();
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    await db.AuthToken.create({
        user_id: userId,
        token_hash: hashToken(challenge),
        type: 'TWO_FACTOR',
        purpose,
        code_hash: hashCode(code),
        expires_at: new Date(Date.now() + TWO_FACTOR_TTL_MS),
    });
    return { challenge, code };
}

// Looks up an open challenge without using it (e.g. to resend a code). Returns null if invalid.
export function findOpenChallenge(challenge, purpose) {
    if (typeof challenge !== 'string' || !challenge) return null;
    return db.AuthToken.findOne({
        token_hash: hashToken(challenge), type: 'TWO_FACTOR', purpose,
        used_at: null, expires_at: { $gt: new Date() },
    }).lean();
}

// Checks a code against its challenge. Every try counts (atomically, so parallel guesses can't
// exceed the limit); the challenge is closed on success or after MAX_CODE_ATTEMPTS wrong codes.
// Returns the AuthToken record on success, otherwise null.
export async function verifyCodeChallenge(challenge, code, purpose) {
    if (typeof challenge !== 'string' || !challenge) return null;
    if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) return null;
    const record = await db.AuthToken.findOneAndUpdate(
        {
            token_hash: hashToken(challenge), type: 'TWO_FACTOR', purpose,
            used_at: null, expires_at: { $gt: new Date() }, attempts: { $lt: MAX_CODE_ATTEMPTS },
        },
        { $inc: { attempts: 1 } },
        { returnDocument: 'after' }
    ).lean();
    if (!record) return null;
    const ok = crypto.timingSafeEqual(Buffer.from(hashCode(code.trim())), Buffer.from(record.code_hash));
    if (ok || record.attempts >= MAX_CODE_ATTEMPTS) {
        await db.AuthToken.updateOne({ _id: record._id }, { used_at: new Date() });
    }
    return ok ? record : null;
}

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
    // UAM-1: letters only (any alphabet), single spaces between words. Same rule as the sign-up form.
    if (!/^\p{L}+( \p{L}+)*$/u.test(name.trim())) {
        return 'Full name can only contain letters and spaces';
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
        has_password: Boolean(u.password_hash),
        google_linked: Boolean(u.google_id),
        status: u.status,
        theme: u.theme,
        animation_speed: u.animation_speed,
        created_at: u.created_at,
    };
}
