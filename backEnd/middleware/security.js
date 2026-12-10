import helmet from 'helmet';
import cors from 'cors';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

const tooMany = (req, res) =>
    res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' } });

// SEC-2: security headers.
export const securityHeaders = helmet();

// SRS 3.4: only the AlgoLens front-end may call the API cross-origin.
// CORS_ORIGIN may list several origins separated by commas.
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim());
export const corsPolicy = cors({ origin: allowedOrigins, credentials: true });

// SEC-7: 100 requests per minute per IP for the API in general.
export const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: tooMany,
});

const accountAndIp = (req) => {
    const account = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `${ipKeyGenerator(req.ip)}|${account}`;
};

// SEC-7: login and password reset limited to 5 failed attempts per 15 minutes per account and IP.
// Only wrong credentials/tokens (400/401) count, so responses like 423 "account locked" (UAM-7)
// or 403 "suspended" still reach the user instead of a generic 429.
export const credentialLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => res.statusCode !== 400 && res.statusCode !== 401,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: accountAndIp,
    handler: tooMany,
});

// forgot-password always answers 200 (so it can't reveal accounts), so count every request.
export const resetRequestLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: accountAndIp,
    handler: tooMany,
});

// The login code steps carry no e-mail: key them on the challenge cookie (one per login attempt)
// and the IP, so people behind one address (a campus network) don't use up each other's tries.
// Wrong codes are also capped per challenge by Better Auth (5, lib/betterAuth.js).
const challengeAndIp = (req) => `${ipKeyGenerator(req.ip)}|${req.cookies?.['algolens.two_factor'] ?? ''}`;

// Wrong login codes: 5 failed tries per challenge and IP per 15 minutes.
export const codeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => res.statusCode !== 400 && res.statusCode !== 401,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: challengeAndIp,
    handler: tooMany,
});

// Sending a login code (first code and "send a new code"): 5 per challenge and IP per 15 minutes.
export const codeSendLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: challengeAndIp,
    handler: tooMany,
});
