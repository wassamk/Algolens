import mongoose from 'mongoose';
import { fromNodeHeaders } from 'better-auth/node';
import { db } from '../models/index.ts';
import { auth, SESSION_COOKIE } from '../lib/betterAuth.js';
import { unauthorized, forbidden } from '../lib/http.js';

/*
 * Who is calling: the Better Auth session cookie, checked against the `sessions` collection on
 * every request (one query: the session joined with its user). A logout in any tab, a password
 * reset or a suspension deletes the session row, so the next request answers 401.
 */

// Better Auth returns the user with its own field names; rebuild the stored document so routes
// get a Mongoose document they can change and save() without a second query.
function toUserDocument(user) {
    const { id, name, emailVerified, createdAt, updatedAt, twoFactorEnabled, ...rest } = user;
    return db.User.hydrate({
        ...rest,
        _id: new mongoose.Types.ObjectId(id),
        full_name: name,
        is_verified: emailVerified,
        two_factor_enabled: twoFactorEnabled,
        created_at: createdAt,
        updated_at: updatedAt,
    });
}

const hasSessionCookie = (req) =>
    typeof req.headers.cookie === 'string' && req.headers.cookie.includes(`${SESSION_COOKIE}=`);

async function loadUser(req, res) {
    if (!hasSessionCookie(req)) return null;     // guests: no query
    const { headers, response } = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
        returnHeaders: true,
    });
    // Better Auth extends a session once a day, and clears the cookie of an ended one.
    for (const cookie of headers?.getSetCookie?.() ?? []) res.append('Set-Cookie', cookie);
    // The cookie names a session that no longer exists (logout elsewhere, password reset,
    // suspension, expiry). Its cookie is cleared above; the client becomes a guest.
    if (!response) throw unauthorized('Your session has ended');
    const user = toUserDocument(response.user);
    if (user.status === 'SUSPENDED') throw forbidden('Account is suspended');
    req.authSession = response.session;
    return user;
}

// Sets req.user if a valid session is present; guests continue as req.user = null.
export async function optionalAuth(req, res, next) {
    req.user = await loadUser(req, res);
    next();
}

export async function requireAuth(req, res, next) {
    req.user = await loadUser(req, res);
    if (!req.user) throw unauthorized();
    next();
}

// SEC-4 / ADM-1: role checks are enforced server-side.
export const requireRole = (...roles) => (req, res, next) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
};

// UAM-5 / BR-3: only verified learners may upload datasets or submit feedback.
export function requireVerified(req, res, next) {
    if (!req.user) throw unauthorized();
    if (!req.user.is_verified) throw forbidden('Please verify your e-mail address first');
    next();
}
