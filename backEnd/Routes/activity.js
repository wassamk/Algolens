import express from 'express';
import { db } from '../models/index.ts';
import { requireVerified } from '../middleware/auth.js';
import { badRequest, notFound, conflict, assertObjectId } from '../lib/http.js';
import { requireVisibleAlgorithmId } from '../lib/catalogue.js';
import {
    receiveCsv, createDataset, datasetWithPreview, findDatasetFor, removeFile, MAX_LEARNER_DATASETS,
} from '../lib/datasets.js';

// Mounted inside the /me router, which already requires authentication
// (BR-2: guests can't bookmark, export, upload or give feedback).
const router = express.Router();

const isInt = (v, min = 0) => Number.isInteger(v) && v >= min;

/* ---------- Bookmarks (CAT-6) ---------- */

router.get('/bookmarks', async (req, res) => {
    const bookmarks = await db.Bookmark.find({ user_id: req.user._id })
        .sort({ created_at: -1 })
        .populate('algorithm_id', 'name slug summary difficulty')
        .lean();
    res.json({ bookmarks });
});

// Idempotent: bookmarking twice is not an error.
router.put('/bookmarks/:algorithmId', async (req, res) => {
    const algorithmId = await requireVisibleAlgorithmId(assertObjectId(req.params.algorithmId, 'algorithmId'));
    const bookmark = await db.Bookmark.findOneAndUpdate(
        { user_id: req.user._id, algorithm_id: algorithmId },
        { $setOnInsert: { created_at: new Date() } },
        { upsert: true, new: true }
    );
    res.json({ bookmark });
});

router.delete('/bookmarks/:algorithmId', async (req, res) => {
    assertObjectId(req.params.algorithmId, 'algorithmId');
    await db.Bookmark.deleteOne({ user_id: req.user._id, algorithm_id: req.params.algorithmId });
    res.status(204).end();
});

/* ---------- Feedback (FBK-1..4) ---------- */

router.get('/feedback', async (req, res) => {
    const feedback = await db.Feedback.find({ user_id: req.user._id })
        .sort({ created_at: -1 })
        .populate('algorithm_id', 'name slug')
        .lean();
    res.json({ feedback });
});

router.post('/feedback', requireVerified, async (req, res) => {
    const { algorithm_id, type, rating, message } = req.body ?? {};
    if (!['RATING', 'BUG', 'SUGGESTION'].includes(type)) {
        throw badRequest('Invalid feedback', { type: 'One of RATING, BUG, SUGGESTION' });
    }
    const algorithmId = await requireVisibleAlgorithmId(assertObjectId(algorithm_id, 'algorithm_id'));

    if (type === 'RATING') {
        if (!isInt(rating, 1) || rating > 5) throw badRequest('Invalid rating', { rating: 'Whole number from 1 to 5' });
        // BR-9: a new rating replaces the previous one.
        const feedback = await db.Feedback.findOneAndUpdate(
            { user_id: req.user._id, algorithm_id: algorithmId, type: 'RATING' },
            { rating, status: 'OPEN', created_at: new Date() },
            { upsert: true, new: true, runValidators: true }
        );
        return res.status(201).json({ feedback });
    }

    if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
        throw badRequest('Invalid message', { message: 'Required, up to 1000 characters' });
    }
    const feedback = await db.Feedback.create({
        user_id: req.user._id,
        algorithm_id: algorithmId,
        type,
        message: message.trim(),
        status: 'OPEN',
        created_at: new Date(),
    });
    res.status(201).json({ feedback });
});

/* ---------- Simulation runs (ADM-8) ---------- */

router.post('/runs', async (req, res) => {
    const { algorithm_id, input_size, total_steps } = req.body ?? {};
    const algorithmId = await requireVisibleAlgorithmId(assertObjectId(algorithm_id, 'algorithm_id'));
    const algo = await db.Algorithm.findById(algorithmId, 'max_input_size');
    const fields = {};
    if (!isInt(input_size)) fields.input_size = 'Non-negative whole number';
    else if (input_size > algo.max_input_size) fields.input_size = `At most ${algo.max_input_size}`;
    if (!isInt(total_steps, 1)) fields.total_steps = 'Positive whole number';
    if (Object.keys(fields).length) throw badRequest('Invalid run', fields);

    const run = await db.SimulationRun.create({
        user_id: req.user._id,
        algorithm_id: algorithmId,
        input_size,
        total_steps,
        steps_viewed: 0,
        reached_end: false,
        started_at: new Date(),
    });
    res.status(201).json({ run });
});

// Progress update from the player; steps_viewed only ever increases.
router.patch('/runs/:id', async (req, res) => {
    assertObjectId(req.params.id);
    const run = await db.SimulationRun.findOne({ _id: req.params.id, user_id: req.user._id });
    if (!run) throw notFound('Run');
    const { steps_viewed, reached_end } = req.body ?? {};
    if (steps_viewed !== undefined) {
        if (!isInt(steps_viewed)) throw badRequest('Invalid progress', { steps_viewed: 'Non-negative whole number' });
        run.steps_viewed = Math.min(Math.max(run.steps_viewed, steps_viewed), run.total_steps);
    }
    if (reached_end === true) run.reached_end = true;
    await run.save();
    res.json({ run });
});

/* ---------- Exports (EXP-5) ---------- */

router.get('/exports', async (req, res) => {
    const exports = await db.Export.find({ user_id: req.user._id })
        .sort({ created_at: -1 })
        .populate('algorithm_id', 'name slug')
        .lean();
    res.json({ exports });
});

// The file itself is rendered in the browser; the server records the event.
router.post('/exports', async (req, res) => {
    const { algorithm_id, format, step } = req.body ?? {};
    if (!['PNG', 'SVG', 'CSV', 'GIF'].includes(format)) throw badRequest('Invalid export', { format: 'One of PNG, SVG, CSV, GIF' });
    if (step !== undefined && step !== null && !isInt(step)) throw badRequest('Invalid export', { step: 'Non-negative whole number' });
    const algorithmId = await requireVisibleAlgorithmId(assertObjectId(algorithm_id, 'algorithm_id'));
    const record = await db.Export.create({
        user_id: req.user._id,
        algorithm_id: algorithmId,
        format,
        step: step ?? undefined,
        created_at: new Date(),
    });
    res.status(201).json({ export: record });
});

/* ---------- Datasets (AIML-7, BR-7) ---------- */

// Built-in datasets (no owner) plus the learner's own uploads.
router.get('/datasets', async (req, res) => {
    const datasets = await db.Dataset.find({ $or: [{ owner_id: null }, { owner_id: req.user._id }] })
        .sort({ owner_id: 1, name: 1 })
        .lean();
    res.json({ datasets });
});

// AIML-8: metadata, detected column types and a preview of the first rows.
router.get('/datasets/:id', async (req, res) => {
    const dataset = await findDatasetFor(assertObjectId(req.params.id), req.user._id);
    res.json(await datasetWithPreview(dataset));
});

// AIML-8, AIML-9, BR-8: multipart/form-data with a "file" field and an optional "name".
router.post('/datasets', requireVerified, receiveCsv, async (req, res) => {
    const owned = await db.Dataset.countDocuments({ owner_id: req.user._id });
    if (owned >= MAX_LEARNER_DATASETS) {
        throw conflict(`You can store at most ${MAX_LEARNER_DATASETS} datasets. Delete one to upload another.`);
    }
    res.status(201).json(await createDataset({ file: req.file, name: req.body?.name, ownerId: req.user._id }));
});

router.delete('/datasets/:id', async (req, res) => {
    const dataset = await db.Dataset.findOne({ _id: assertObjectId(req.params.id), owner_id: req.user._id });
    if (!dataset) throw notFound('Dataset');
    await removeFile(dataset.file_ref);
    await dataset.deleteOne();
    res.status(204).end();
});

export default router;
