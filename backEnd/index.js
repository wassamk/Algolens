import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import apiRouter from './Routes/index.js';
import { errorHandler, sanitizeBody } from './lib/http.js';
import { securityHeaders, corsPolicy, apiLimiter } from './middleware/security.js';

const app = express();

app.use(securityHeaders);
app.use(corsPolicy);
app.use('/api', apiLimiter);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(sanitizeBody);

app.get('/', (req, res) => {
    res.send("Basic")
})

app.use('/api/v1', apiRouter);

app.use((req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` } });
});
app.use(errorHandler);

const PORT = 4000;

app.listen(PORT, () => {
    console.log(`http://localhost:${PORT}`);
})
