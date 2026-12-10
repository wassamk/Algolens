import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { db } from '../models/index.ts';

/*
 * Helpers shared by Better Auth (lib/betterAuth.js) and the Express routes. Sessions, sign-in,
 * e-mail verification, password reset and the login code are Better Auth's; what is left here
 * is the AlgoLens side: password hashing (bcrypt, so hashes from before Better Auth still
 * work), input rules, the public view of a user, and the e-mailed code that confirms deleting
 * an account.
 */

export const BCRYPT_COST = 12;                       // SEC-1: >= 10
export const MAX_FAILED_LOGINS = 5;                  // UAM-7
export const LOCK_MS = 15 * 60 * 1000;
export const CODE_TTL_MS = 10 * 60 * 1000;           // e-mailed codes are valid for 10 minutes
export const MAX_CODE_ATTEMPTS = 5;                  // then the challenge is burned

export const hashPassword = (pw) => bcrypt.hash(pw, BCRYPT_COST);
// Google-only accounts have no password: no password can match.
export const checkPassword = async (pw, hash) =>
    typeof pw === 'string' && typeof hash === 'string' && hash.length > 0 && bcrypt.compare(pw, hash);

export function authSecret() {
    const s = process.env.BETTER_AUTH_SECRET;
    if (!s) throw new Error('BETTER_AUTH_SECRET is not defined');
    return s;
}

/* ---------- sign-in methods (Better Auth `accounts`) ---------- */

// has_password / google_linked for each user id, from one query.
export async function signInMethods(userIds) {
    const rows = await db.Account.find({ userId: { $in: userIds } }, 'userId providerId').lean();
    const methods = new Map(userIds.map((id) => [String(id), { has_password: false, google_linked: false }]));
    for (const row of rows) {
        const m = methods.get(String(row.userId));
        if (!m) continue;
        if (row.providerId === 'credential') m.has_password = true;
        if (row.providerId === 'google') m.google_linked = true;
    }
    return methods;
}

export const credentialAccount = (userId) =>
    db.Account.findOne({ userId, providerId: 'credential' }, 'password').lean();

// Ends every session of a user (suspension). The next request of any of them answers 401.
export const endAllSessions = (userId) => db.Session.deleteMany({ userId });

/* ---------- e-mailed 6-digit codes (confirming account deletion) ---------- */

// Keyed hash so a leaked database row doesn't let anyone brute-force the 10^6 codes offline.
const hashCode = (code) => crypto.createHmac('sha256', authSecret()).update(code).digest('hex');
const hashChallenge = (challenge) => crypto.createHash('sha256').update(challenge).digest('hex');
const codePrefix = (purpose, userId) => `code:${purpose}:${userId}:`;

// Creates a challenge for one purpose and returns the raw challenge token and the code to e-mail.
// Older open challenges of the same user and purpose are closed, so only the newest code works.
// Stored as a Verification row: identifier `code:<purpose>:<user id>:<sha256(challenge)>`,
// value `<hmac(code)>:<attempts>`.
export async function issueCodeChallenge(userId, purpose) {
    const prefix = codePrefix(purpose, userId);
    await db.Verification.deleteMany({ identifier: { $regex: `^${prefix}` } });
    const challenge = crypto.randomBytes(32).toString('base64url');
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    const now = new Date();
    await db.Verification.create({
        identifier: prefix + hashChallenge(challenge),
        value: `${hashCode(code)}:0`,
        expiresAt: new Date(now.getTime() + CODE_TTL_MS),
        createdAt: now,
        updatedAt: now,
    });
    return { challenge, code };
}

// Checks a code against its challenge. Every try counts: the attempt counter is raised with a
// compare-and-set on the stored value, so parallel guesses can't exceed the limit. The challenge
// is closed on success or after MAX_CODE_ATTEMPTS wrong codes. Returns true when the code is right.
export async function verifyCodeChallenge(userId, purpose, challenge, code) {
    if (typeof challenge !== 'string' || !challenge) return false;
    if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) return false;
    const identifier = codePrefix(purpose, userId) + hashChallenge(challenge);
    const record = await db.Verification.findOne({ identifier, expiresAt: { $gt: new Date() } }).lean();
    if (!record) return false;
    const [codeHash, count] = record.value.split(':');
    const attempts = Number(count) + 1;
    if (!(attempts <= MAX_CODE_ATTEMPTS)) return false;
    const counted = await db.Verification.findOneAndUpdate(
        { _id: record._id, value: record.value },
        { value: `${codeHash}:${attempts}`, updatedAt: new Date() },
    );
    if (!counted) return false;     // a parallel attempt got there first
    const ok = crypto.timingSafeEqual(Buffer.from(hashCode(code.trim())), Buffer.from(codeHash));
    if (ok || attempts >= MAX_CODE_ATTEMPTS) await db.Verification.deleteOne({ _id: record._id });
    return ok;
}

/* ---------- input rules ---------- */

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

// The user as the API shows it. `methods` comes from signInMethods(); never send account rows.
export function publicUser(u, methods = { has_password: false, google_linked: false }) {
    return {
        id: u._id,
        full_name: u.full_name,
        email: u.email,
        role: u.role,
        is_verified: u.is_verified,
        has_password: methods.has_password,
        google_linked: methods.google_linked,
        status: u.status,
        theme: u.theme,
        animation_speed: u.animation_speed,
        created_at: u.created_at,
    };
}
