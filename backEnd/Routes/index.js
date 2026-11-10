import express from 'express';
import authRouter from './auth.js';
import meRouter from './me.js';
import catalogueRouter from './catalogue.js';
import adminRouter from './admin.js';

// Mounted at /api/v1 (SRS 3.4).
const router = express.Router();

router.use('/auth', authRouter);
router.use('/me', meRouter);
router.use('/admin', adminRouter);
router.use('/', catalogueRouter);

export default router;
