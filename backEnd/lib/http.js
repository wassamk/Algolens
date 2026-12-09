import mongoose from 'mongoose';

// Error shape required by the SRS (3.4): { error: { code, message, fields } }
export class HttpError extends Error {
    constructor(status, code, message, fields) {
        super(message);
        this.status = status;
        this.code = code;
        this.fields = fields;
    }
}

export const badRequest = (message, fields) => new HttpError(400, 'VALIDATION_ERROR', message, fields);
export const unauthorized = (message = 'Authentication required') => new HttpError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'You do not have permission to do this') => new HttpError(403, 'FORBIDDEN', message);
export const notFound = (what = 'Resource') => new HttpError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (message) => new HttpError(409, 'CONFLICT', message);

export function errorHandler(err, req, res, next) {
    if (err instanceof HttpError) {
        return res.status(err.status).json({ error: { code: err.code, message: err.message, fields: err.fields } });
    }
    if (err instanceof mongoose.Error.ValidationError) {
        const fields = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input', fields } });
    }
    if (err instanceof mongoose.Error.CastError) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: `Invalid ${err.path}` } });
    }
    if (err?.code === 11000) {
        return res.status(409).json({ error: { code: 'CONFLICT', message: 'Duplicate value', fields: err.keyValue } });
    }
    if (err?.type === 'entity.parse.failed') {
        return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Malformed JSON body' } });
    }
    console.error(err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
}

// SEC-6: strip MongoDB operator keys ($gt, $where, a.b) from request bodies.
// Works in place (no copy of every body). Kept values are never reassigned, so an own
// '__proto__' key from JSON.parse stays an own data property and never hits the prototype setter.
// Runs before multer: multipart fields (null-prototype objects) are not covered here.
function stripOperatorKeys(v) {
    if (Array.isArray(v)) {
        for (let i = 0; i < v.length; i++) {
            const item = v[i];
            if (item !== null && typeof item === 'object') stripOperatorKeys(item);
        }
        return;
    }
    for (const k in v) {
        if (!Object.hasOwn(v, k)) continue;
        if (k.charCodeAt(0) === 36 /* $ */ || k.includes('.')) {
            delete v[k];
            continue;
        }
        const val = v[k];
        if (val !== null && typeof val === 'object') stripOperatorKeys(val);
    }
}

export function sanitizeBody(req, res, next) {
    const body = req.body;
    if (body !== null && typeof body === 'object') stripOperatorKeys(body);
    next();
}

export function assertObjectId(id, field = 'id') {
    if (!mongoose.isValidObjectId(id)) throw badRequest(`Invalid ${field}`, { [field]: 'Must be a valid id' });
    return id;
}

// Query values are always read as plain strings so operators can't be injected via ?a[$ne]=x
export const qs = (v) => (typeof v === 'string' ? v : undefined);

export function pick(obj, keys) {
    const out = {};
    for (const k of keys) if (obj?.[k] !== undefined) out[k] = obj[k];
    return out;
}

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
