import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import apiRouter from './Routes/index.js';
import { errorHandler, sanitizeBody } from './lib/http.js';
import {
    securityHeaders, corsPolicy, apiLimiter, credentialLimiter, resetRequestLimiter, codeLimiter, codeSendLimiter,
} from './middleware/security.js';
import { authHandler, AUTH_BASE_PATH } from './lib/betterAuth.js';

const app = express();

app.use(securityHeaders);
app.use(corsPolicy);
app.use('/api', apiLimiter);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(sanitizeBody);

// Authentication is Better Auth's (lib/betterAuth.js). It runs after the JSON parser so the
// limiters can key on the e-mail; Better Auth reads the parsed body. SEC-7 limits per endpoint:
const authPath = (p) => `${AUTH_BASE_PATH}${p}`;
app.use(authPath('/sign-in/email'), credentialLimiter);
app.use(authPath('/reset-password'), credentialLimiter);
app.use(authPath('/request-password-reset'), resetRequestLimiter);
app.use(authPath('/send-verification-email'), resetRequestLimiter);
app.use(authPath('/two-factor/verify-otp'), codeLimiter);
app.use(authPath('/two-factor/send-otp'), codeSendLimiter);
app.all(authPath('/*splat'), authHandler);

app.use('/api/v1', apiRouter);

app.use((req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` } });
});
app.use(errorHandler);

const PORT = 4000;

app.listen(PORT, () => {
    console.log(`http://localhost:${PORT}`);
})
