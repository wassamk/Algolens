import express from 'express';
import meRouter from './me.js';
import catalogueRouter from './catalogue.js';
import adminRouter from './admin.js';

// Mounted at /api/v1 (SRS 3.4). /api/v1/auth is Better Auth's (lib/betterAuth.js, index.js).
const router = express.Router();

router.use('/me', meRouter);
router.use('/admin', adminRouter);
router.use('/', catalogueRouter);

export default router;
