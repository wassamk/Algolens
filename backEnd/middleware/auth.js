import { db } from '../models/index.ts';
import { verifyAccessToken, isSessionActive } from '../lib/auth.js';
import { unauthorized, forbidden } from '../lib/http.js';

async function loadUser(req) {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) return null;
    let payload;
    try {
        payload = verifyAccessToken(token);
    } catch {
        throw unauthorized('Invalid or expired access token');
    }
    // The session must still exist: after a logout (in any tab), a password change or a
    // suspension, its access tokens stop working at once. The client then tries a refresh,
    // which fails too, and signs the user out.
    // Tokens without a sid are refused before any query (as before). Otherwise the session check
    // and the user lookup run in parallel: one round trip instead of two, same order of checks.
    if (typeof payload.sid !== 'string' || !payload.sid) throw unauthorized('Your session has ended');
    const [active, user] = await Promise.all([
        isSessionActive(payload.sid, payload.sub),
        db.User.findById(payload.sub),      // hydrated: routes call req.user.save()
    ]);
    if (!active) throw unauthorized('Your session has ended');
    if (!user) throw unauthorized('Account no longer exists');
    if (user.status === 'SUSPENDED') throw forbidden('Account is suspended');
    return user;
}

// Sets req.user if a valid token is present; guests continue as req.user = null.
export async function optionalAuth(req, res, next) {
    req.user = await loadUser(req);
    next();
}

export async function requireAuth(req, res, next) {
    req.user = await loadUser(req);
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
