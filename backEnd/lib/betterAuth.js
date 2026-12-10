import { AsyncLocalStorage } from 'node:async_hooks';
import mongoose from 'mongoose';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { deleteSessionCookie } from 'better-auth/cookies';
import { generateRandomString } from 'better-auth/crypto';
import { toNodeHandler } from 'better-auth/node';
import { db } from '../models/index.ts';
import {
    hashPassword, checkPassword, validatePassword, validateFullName, normalizeEmail, isEmail,
    MAX_FAILED_LOGINS, LOCK_MS,
} from './auth.js';
import { sendVerificationEmail, sendPasswordResetEmail, sendCodeEmail } from './mailer.js';

/*
 * Authentication: Better Auth, mounted at /api/v1/auth (index.js).
 *
 * - Sessions live in `sessions`; the browser holds a signed, HTTP-only `algolens.session_token`
 *   cookie. Deleting a session row (logout, password reset, suspension) ends it on the next
 *   request (cookie cache off on purpose).
 * - Users stay in the existing `users` collection with AlgoLens field names (mapped below), so
 *   every user_id reference keeps working. Passwords (bcrypt) and the Google link are in
 *   `accounts`; reset tokens and login challenges in `verifications`. Those collections use
 *   Better Auth's own field names (see `session` below).
 * - SEC: two-step login is mandatory. Every user has two_factor_enabled; the twoFactor plugin
 *   turns a password sign-in into a challenge (`algolens.two_factor` cookie) finished with a
 *   6-digit code e-mailed by POST /two-factor/send-otp. The plugin only does this for password
 *   sign-in, so `googleTwoFactor` below does the same for Google.
 * - The AlgoLens rules Better Auth does not have live in hooks: name and password rules
 *   (UAM-1/2), account lockout (UAM-7), suspension, and marking the e-mail verified when the
 *   login code is entered (the code only reaches that inbox).
 * - A verification or code e-mail that cannot be sent answers 503 MAIL_FAILED (see handler),
 *   and a sign-up whose verification e-mail failed is removed again (UAM-3).
 */

const APP_URL = process.env.APP_URL || 'http://localhost:5173';
export const AUTH_BASE_PATH = '/api/v1/auth';
export const COOKIE_PREFIX = 'algolens';
export const SESSION_COOKIE = `${COOKIE_PREFIX}.session_token`;
const TWO_FACTOR_TTL_S = 10 * 60;       // the challenge cookie and the e-mailed code: 10 minutes

const googleConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const trustedOrigins = [
    ...new Set([APP_URL, ...(process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean)]),
];

/* ---------- e-mail ---------- */

// Per request: did an e-mail fail? Read by the handler at the bottom of this file.
const requestState = new AsyncLocalStorage();

// Better Auth hands its callbacks its own user shape (`name`, not `full_name`).
const mailUser = (user) => ({ full_name: user.name, email: user.email });

async function deliver(send) {
    try {
        await send();
    } catch (err) {
        console.error(`[mail] ${err.message}`);
        const state = requestState.getStore();
        if (state) state.mailFailed = true;
        throw err;
    }
}

/* ---------- hooks ---------- */

const fail = (status, code, message, fields) => new APIError(status, { code, message, ...(fields ? { fields } : {}) });
// Duck-typed: the error Better Auth hands to hooks need not be this module's APIError class.
const isAPIError = (value) => value instanceof Error && typeof value.statusCode === 'number';
const accountLocked = () => fail('LOCKED', 'ACCOUNT_LOCKED', 'Too many failed attempts. Your account is locked for 15 minutes.');

// UAM-1 / UAM-2: the rules the sign-up form shows, enforced here too. Returns the cleaned body.
function checkSignUp(body) {
    const fields = {};
    const nameErr = validateFullName(body?.name);
    if (nameErr) fields.full_name = nameErr;
    if (!isEmail(normalizeEmail(body?.email))) fields.email = 'Enter a valid e-mail address';
    const pwErr = validatePassword(body?.password);
    if (pwErr) fields.password = pwErr;
    if (Object.keys(fields).length) throw fail('BAD_REQUEST', 'VALIDATION_ERROR', 'Invalid registration details', fields);
    return { ...body, name: body.name.trim() };
}

function checkNewPassword(password) {
    const err = validatePassword(password);
    if (err) throw fail('BAD_REQUEST', 'VALIDATION_ERROR', 'Invalid password', { password: err });
}

const before = createAuthMiddleware(async (ctx) => {
    switch (ctx.path) {
        case '/sign-up/email':
            return { context: { body: checkSignUp(ctx.body) } };
        case '/reset-password':
            return checkNewPassword(ctx.body?.newPassword);
        case '/change-password':
            return checkNewPassword(ctx.body?.newPassword);
        case '/sign-in/email': {
            // UAM-7: a locked account is refused before the password is even checked.
            const user = await db.User.findOne({ email: normalizeEmail(ctx.body?.email) }, 'locked_until').lean();
            if (user?.locked_until && user.locked_until > new Date()) throw accountLocked();
            return;
        }
        case '/update-user':
            // Profile changes go through PATCH /me, which applies the AlgoLens rules.
            throw fail('NOT_FOUND', 'NOT_FOUND', 'Use PATCH /api/v1/me to update the profile');
    }
});

// UAM-7: count wrong passwords per account; the fifth locks it for 15 minutes.
async function countSignInAttempt(ctx) {
    const email = normalizeEmail(ctx.body?.email);
    const returned = ctx.context.returned;
    if (isAPIError(returned)) {
        if (returned.statusCode !== 401) return;
        const user = await db.User.findOneAndUpdate(
            { email },
            { $inc: { failed_login_attempts: 1 } },
            { returnDocument: 'after', projection: 'failed_login_attempts' },
        ).lean();
        if (user && user.failed_login_attempts >= MAX_FAILED_LOGINS) {
            await db.User.updateOne({ _id: user._id }, { failed_login_attempts: 0, locked_until: new Date(Date.now() + LOCK_MS) });
            throw accountLocked();
        }
        return;
    }
    // Right password (the login code comes next): start counting from zero again.
    await db.User.updateOne(
        { email, $or: [{ failed_login_attempts: { $gt: 0 } }, { locked_until: { $ne: null } }] },
        { failed_login_attempts: 0, $unset: { locked_until: 1 } },
    );
}

/*
 * SEC: two-step login for Google too. The twoFactor plugin only intercepts password sign-in
 * (/sign-in/email), so after Google's callback has created the session this does what the
 * plugin does there: drop the session (its cookie never leaves the server), open a 2FA
 * challenge for the user and set the challenge cookie. The redirect still goes to the
 * callbackURL the login page gave (/login?step=code), which asks for the e-mailed code.
 */
async function googleTwoFactor(ctx) {
    const data = ctx.context.newSession;
    if (!data?.user?.twoFactorEnabled) return;
    deleteSessionCookie(ctx, true);
    await ctx.context.internalAdapter.deleteSession(data.session.token);
    ctx.context.setNewSession(null);

    const cookie = ctx.context.createAuthCookie('two_factor', { maxAge: TWO_FACTOR_TTL_S });
    const identifier = `2fa-${generateRandomString(20)}`;
    const expiresAt = new Date(Date.now() + TWO_FACTOR_TTL_S * 1000);
    await ctx.context.internalAdapter.createVerificationValue({ value: data.user.id, identifier, expiresAt });
    await ctx.context.internalAdapter.createVerificationValue({ value: '0', identifier: `2fa-attempts-${identifier}`, expiresAt });
    await ctx.setSignedCookie(cookie.name, identifier, ctx.context.secret, cookie.attributes);

    const returned = ctx.context.returned;
    const location = (isAPIError(returned) && new Headers(returned.headers ?? undefined).get('location')) || `${APP_URL}/login?step=code`;
    throw ctx.redirect(location);
}

const after = createAuthMiddleware(async (ctx) => {
    switch (ctx.path) {
        case '/sign-in/email':
            return countSignInAttempt(ctx);
        case '/callback/:id':
            return googleTwoFactor(ctx);
        case '/two-factor/verify-otp': {
            // UAM-3: the code was e-mailed to the account, so entering it proves the inbox,
            // just as the verification link does.
            const user = ctx.context.returned?.user;
            if (!isAPIError(ctx.context.returned) && user && !user.emailVerified) {
                await db.User.updateOne({ _id: user.id }, { is_verified: true });
            }
            return;
        }
    }
});

/* ---------- Better Auth ---------- */

export const auth = betterAuth({
    appName: 'AlgoLens',
    baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:4000',
    basePath: AUTH_BASE_PATH,
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins,
    // models/index.ts has connected before this module runs (top-level await).
    database: mongodbAdapter(mongoose.connection.db, { client: mongoose.connection.getClient() }),

    user: {
        modelName: 'users',
        fields: { name: 'full_name', emailVerified: 'is_verified', createdAt: 'created_at', updatedAt: 'updated_at' },
        additionalFields: {
            // BR-4: never set by the client; admins are created directly in the database.
            role: { type: 'string', required: true, defaultValue: 'LEARNER', input: false },
            status: { type: 'string', required: true, defaultValue: 'ACTIVE', input: false },
            theme: { type: 'string', required: false, defaultValue: 'SYSTEM', input: false },
            animation_speed: { type: 'number', required: false, defaultValue: 1, input: false },
            failed_login_attempts: { type: 'number', required: false, defaultValue: 0, input: false, returned: false },
            locked_until: { type: 'date', required: false, input: false, returned: false },
        },
    },
    // The collections Better Auth owns keep its field names (userId, expiresAt, …): its MongoDB
    // adapter stores references as ObjectIds only under their own names (a renamed `user_id` is
    // queried as a string and never matches).
    session: {
        modelName: 'sessions',
        expiresIn: 7 * 24 * 60 * 60,        // 7 days, extended once a day while in use
        updateAge: 24 * 60 * 60,
        cookieCache: { enabled: false },     // every request checks the session row
    },
    account: {
        modelName: 'accounts',
        // Google links to an existing account with the same, verified e-mail. An unverified
        // account is not linked (requireLocalEmailVerified, the default), so nobody can take over
        // an address by signing up with it before its owner signs in with Google.
        accountLinking: { enabled: true, trustedProviders: ['google'] },
    },
    verification: { modelName: 'verifications' },

    emailAndPassword: {
        enabled: true,
        minPasswordLength: 8,
        maxPasswordLength: 128,
        autoSignIn: false,                   // sign-up starts no session (UAM-3)
        requireEmailVerification: false,     // the login code verifies the address too
        // bcrypt, so password hashes from before Better Auth keep working (SEC-1).
        password: { hash: hashPassword, verify: ({ hash, password }) => checkPassword(password, hash) },
        resetPasswordTokenExpiresIn: 30 * 60,            // UAM-8
        revokeSessionsOnPasswordReset: true,
        // The link opens the AlgoLens page, which posts the token to /reset-password. The answer
        // never says whether the account exists, so a failed e-mail is only logged here.
        sendResetPassword: async ({ user, token }) => {
            await sendPasswordResetEmail(mailUser(user), token).catch((err) => console.error(`[mail] ${err.message}`));
        },
        onPasswordReset: async ({ user }) => {
            await db.User.updateOne({ _id: user.id }, { failed_login_attempts: 0, $unset: { locked_until: 1 } });
        },
    },
    emailVerification: {
        sendOnSignUp: true,
        expiresIn: 24 * 60 * 60,             // UAM-4
        autoSignInAfterVerification: false,
        // The link opens the AlgoLens page, which calls GET /verify-email?token=…
        sendVerificationEmail: ({ user, token }) => deliver(() => sendVerificationEmail(mailUser(user), token)),
    },
    socialProviders: googleConfigured ? {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            prompt: 'select_account',
            ...(process.env.GOOGLE_REDIRECT_URI ? { redirectURI: process.env.GOOGLE_REDIRECT_URI } : {}),
            // UAM-1: names follow the sign-up rule; fall back on the e-mail's local part.
            mapProfileToUser: (profile) => {
                const name = typeof profile.name === 'string' ? profile.name.trim().slice(0, 100) : '';
                return { name: validateFullName(name) ? profile.email.split('@')[0].slice(0, 100).padEnd(2, '_') : name };
            },
        },
    } : {},

    plugins: [
        twoFactor({
            issuer: 'AlgoLens',
            totpOptions: { disable: true },           // e-mailed codes only
            twoFactorCookieMaxAge: TWO_FACTOR_TTL_S,
            otpOptions: {
                period: TWO_FACTOR_TTL_S / 60,         // minutes
                digits: 6,
                allowedAttempts: 5,
                storeOTP: 'hashed',
                sendOTP: ({ user, otp }) => deliver(() => sendCodeEmail(mailUser(user), otp, 'LOGIN')),
            },
            schema: {
                user: { fields: { twoFactorEnabled: 'two_factor_enabled' } },
                twoFactor: { modelName: 'twofactors' },
            },
        }),
    ],

    databaseHooks: {
        user: {
            create: {
                // BR-4 and SEC: every new account is an active learner with two-step login on.
                before: async (user) => ({
                    data: { ...user, role: 'LEARNER', status: 'ACTIVE', twoFactorEnabled: true },
                }),
            },
        },
        session: {
            create: {
                // Every sign-in (password, login code, Google) ends in a new session: refuse
                // suspended and locked accounts here, once for all of them.
                before: async (session) => {
                    const user = await db.User.findById(session.userId, 'status locked_until').lean();
                    if (!user) return false;
                    if (user.status === 'SUSPENDED') throw fail('FORBIDDEN', 'ACCOUNT_SUSPENDED', 'Account is suspended');
                    if (user.locked_until && user.locked_until > new Date()) throw accountLocked();
                },
            },
        },
    },

    hooks: { before, after },
    advanced: {
        cookiePrefix: COOKIE_PREFIX,
        // Rate limits are the Express limiters (middleware/security.js), the same in every environment.
    },
    rateLimit: { enabled: false },
});

/* ---------- Express handler ---------- */

const MAIL_FAILED = {
    code: 'MAIL_FAILED',
    message: 'We could not send the e-mail right now. Please try again in a few minutes.',
};

// A sign-up whose verification e-mail failed is removed, so signing up again works (UAM-3).
async function removeFailedSignUp(response) {
    const id = (await response.clone().json().catch(() => null))?.user?.id;
    if (!id || !mongoose.isValidObjectId(id)) return;
    const removed = await db.User.deleteOne({ _id: id, is_verified: false });
    if (removed.deletedCount) await db.Account.deleteMany({ userId: id });
}

// An after hook can replace Better Auth's answer but not its status code: the lockout raised
// after a wrong password (countSignInAttempt) would still go out as 401. Restore 423 (UAM-7),
// which the credential limiter also leaves uncounted.
async function withLockedStatus(response) {
    if (response.status !== 401) return response;
    const body = await response.clone().json().catch(() => null);
    if (body?.code !== 'ACCOUNT_LOCKED') return response;
    return new Response(response.body, { status: 423, headers: response.headers });
}

// Runs Better Auth for one request and answers 503 MAIL_FAILED when an e-mail it had to send failed.
export const authHandler = toNodeHandler(async (request) => {
    const state = { mailFailed: false };
    const path = new URL(request.url).pathname;
    const response = await requestState.run(state, () => auth.handler(request));
    if (!state.mailFailed) return path === `${AUTH_BASE_PATH}/sign-in/email` ? withLockedStatus(response) : response;
    if (path === `${AUTH_BASE_PATH}/sign-up/email`) await removeFailedSignUp(response);
    return Response.json(MAIL_FAILED, { status: 503 });
});
