import express from 'express';
import { db } from '../models/index.ts';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { receiveCsv, createDataset, replaceDatasetFile, removeFile } from '../lib/datasets.js';
import { endAllSessions, publicUser, signInMethods } from '../lib/auth.js';
import { badRequest, notFound, conflict, forbidden, assertObjectId, pick, qs, escapeRegex } from '../lib/http.js';

const router = express.Router();
router.use(requireAuth, requireRole('ADMIN')); // ADM-1

/*
 * Generic create / update / delete for content collections. Every write is audited (ADM-9).
 * Destructive actions are confirmed in the UI (ADM-10); the server enforces referential rules.
 */
function crud(path, { model, label, fields, list, beforeDelete }) {
    router.get(`/${path}`, async (req, res) => {
        const filter = list ? list(req) : {};
        res.json({ items: await model.find(filter).lean() });
    });

    router.get(`/${path}/:id`, async (req, res) => {
        const item = await model.findById(assertObjectId(req.params.id)).lean();
        if (!item) throw notFound(label);
        res.json({ item });
    });

    router.post(`/${path}`, async (req, res) => {
        const item = await model.create(pick(req.body, fields));
        await audit(req, 'CREATE', label, item._id);
        res.status(201).json({ item });
    });

    router.patch(`/${path}/:id`, async (req, res) => {
        const item = await model.findById(assertObjectId(req.params.id));
        if (!item) throw notFound(label);
        item.set(pick(req.body, fields));
        await item.save();
        await audit(req, 'UPDATE', label, item._id);
        res.json({ item });
    });

    router.delete(`/${path}/:id`, async (req, res) => {
        const item = await model.findById(assertObjectId(req.params.id));
        if (!item) throw notFound(label);
        if (beforeDelete) await beforeDelete(item);
        await item.deleteOne();
        await audit(req, 'DELETE', label, item._id);
        res.status(204).end();
    });
}

const byParent = (key) => (req) => {
    const v = qs(req.query[key]);
    return v ? { [key]: assertObjectId(v, key) } : {};
};

// ADM-2: courses and topics (create, edit, reorder via display_order, publish/unpublish).
crud('courses', {
    model: db.Course, label: 'COURSE',
    fields: ['code', 'name', 'display_order', 'is_published'],
    beforeDelete: async (c) => {
        if (await db.Topic.exists({ course_id: c._id })) throw conflict('Delete or move this course\'s topics first');
    },
});

crud('topics', {
    model: db.Topic, label: 'TOPIC',
    fields: ['course_id', 'name', 'display_order', 'is_published'],
    list: byParent('course_id'),
    beforeDelete: async (t) => {
        if (await db.Algorithm.exists({ topic_id: t._id })) throw conflict('Delete or move this topic\'s algorithms first');
    },
});

// ADM-3 / BR-6: algorithms referenced by runs, bookmarks or feedback can only be unpublished.
crud('algorithms', {
    model: db.Algorithm, label: 'ALGORITHM',
    fields: ['topic_id', 'name', 'slug', 'summary', 'pseudocode', 'time_best', 'time_average', 'time_worst',
        'space_complexity', 'difficulty', 'max_input_size', 'is_published', 'guest_access'],
    list: byParent('topic_id'),
    beforeDelete: async (a) => {
        const [run, bm, fb] = await Promise.all([
            db.SimulationRun.exists({ algorithm_id: a._id }),
            db.Bookmark.exists({ algorithm_id: a._id }),
            db.Feedback.exists({ algorithm_id: a._id }),
        ]);
        if (run || bm || fb) throw conflict('This algorithm is in use and can only be unpublished');
        await Promise.all([
            db.AlgorithmParameter.deleteMany({ algorithm_id: a._id }),
            db.PresetExample.deleteMany({ algorithm_id: a._id }),
        ]);
    },
});

crud('parameters', {
    model: db.AlgorithmParameter, label: 'ALGORITHM_PARAMETER',
    fields: ['algorithm_id', 'name', 'data_type', 'default_value', 'min_value', 'max_value', 'options'],
    list: byParent('algorithm_id'),
});

// ADM-4
crud('presets', {
    model: db.PresetExample, label: 'PRESET_EXAMPLE',
    fields: ['algorithm_id', 'title', 'input_data', 'parameter_values', 'expected_output'],
    list: byParent('algorithm_id'),
});

/* ---------- Built-in datasets (ADM-5) ---------- */
// Same validation as learner uploads; multipart/form-data with "file" and optional "name".

router.get('/datasets', async (req, res) => {
    res.json({ items: await db.Dataset.find({ owner_id: null }).lean() });
});

router.post('/datasets', receiveCsv, async (req, res) => {
    const result = await createDataset({ file: req.file, name: req.body?.name, ownerId: null });
    await audit(req, 'CREATE', 'DATASET', result.dataset._id);
    res.status(201).json(result);
});

router.put('/datasets/:id', receiveCsv, async (req, res) => {
    const ds = await db.Dataset.findOne({ _id: assertObjectId(req.params.id), owner_id: null });
    if (!ds) throw notFound('Dataset');
    const result = await replaceDatasetFile(ds, req.file, req.body?.name);
    await audit(req, 'UPDATE', 'DATASET', ds._id);
    res.json(result);
});

router.delete('/datasets/:id', async (req, res) => {
    const ds = await db.Dataset.findOne({ _id: assertObjectId(req.params.id), owner_id: null });
    if (!ds) throw notFound('Dataset');
    await removeFile(ds.file_ref);
    await ds.deleteOne();
    await audit(req, 'DELETE', 'DATASET', ds._id);
    res.status(204).end();
});

/* ---------- Users (ADM-6, BR-5) ---------- */

const USER_DEFAULTS = Object.fromEntries(
    ['theme', 'animation_speed'].map((p) => [p, db.User.schema.path(p).defaultValue])
);

router.get('/users', async (req, res) => {
    const filter = {};
    const q = qs(req.query.q)?.trim();
    if (q) {
        const rx = new RegExp(escapeRegex(q), 'i');
        filter.$or = [{ full_name: rx }, { email: rx }];
    }
    const role = qs(req.query.role);
    if (role) filter.role = role;
    const status = qs(req.query.status);
    if (status) filter.status = status;
    const users = await db.User.find(filter).sort({ created_at: -1 }).limit(200).lean();
    const methods = await signInMethods(users.map((u) => u._id));
    // lean() skips schema defaults; fill the ones publicUser reads, as a hydrated document would.
    res.json({ users: users.map((u) => publicUser({ ...USER_DEFAULTS, ...u }, methods.get(String(u._id)))) });
});

router.get('/users/:id', async (req, res) => {
    const id = assertObjectId(req.params.id);
    const [user, methods] = await Promise.all([db.User.findById(id), signInMethods([id])]);
    if (!user) throw notFound('User');
    res.json({ user: publicUser(user, methods.get(String(id))) });
});

async function setStatus(req, res, status) {
    const user = await db.User.findById(assertObjectId(req.params.id));
    if (!user) throw notFound('User');
    if (user.role === 'ADMIN') throw forbidden('Administrators cannot suspend or reactivate other administrators');
    user.status = status;
    user.updated_at = new Date();
    await user.save();
    // A suspension ends every session of the user: their next request answers 401.
    const [, , methods] = await Promise.all([
        status === 'SUSPENDED' ? endAllSessions(user._id) : null,
        audit(req, status === 'SUSPENDED' ? 'SUSPEND' : 'ACTIVATE', 'USER', user._id),
        signInMethods([user._id]),
    ]);
    res.json({ user: publicUser(user, methods.get(String(user._id))) });
}

router.post('/users/:id/suspend', (req, res) => setStatus(req, res, 'SUSPENDED'));
router.post('/users/:id/activate', (req, res) => setStatus(req, res, 'ACTIVE'));

/* ---------- Feedback (ADM-7) ---------- */

router.get('/feedback', async (req, res) => {
    const filter = {};
    const type = qs(req.query.type);
    if (type) filter.type = type;
    const status = qs(req.query.status);
    if (status) filter.status = status;
    const algorithm = qs(req.query.algorithm_id);
    if (algorithm) filter.algorithm_id = assertObjectId(algorithm, 'algorithm_id');
    const feedback = await db.Feedback.find(filter)
        .sort({ created_at: -1 })
        .populate('algorithm_id', 'name slug')
        .populate('user_id', 'full_name email')
        .lean();
    res.json({ feedback });
});

router.patch('/feedback/:id', async (req, res) => {
    const status = req.body?.status;
    if (!['OPEN', 'IN_REVIEW', 'RESOLVED'].includes(status)) {
        throw badRequest('Invalid status', { status: 'One of OPEN, IN_REVIEW, RESOLVED' });
    }
    const fb = await db.Feedback.findByIdAndUpdate(assertObjectId(req.params.id), { status }, { returnDocument: 'after' });
    if (!fb) throw notFound('Feedback');
    await audit(req, 'UPDATE', 'FEEDBACK', fb._id);
    res.json({ feedback: fb });
});

/* ---------- Statistics (ADM-8) ---------- */
// ?from=2026-09-01&to=2026-12-31 (defaults to the last 30 days)

function dateRange(req) {
    const to = qs(req.query.to) ? new Date(req.query.to) : new Date();
    const from = qs(req.query.from) ? new Date(req.query.from) : new Date(to.getTime() - 30 * 86400000);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
        throw badRequest('Invalid date range', { from: 'ISO date', to: 'ISO date' });
    }
    return { from, to };
}

router.get('/stats', async (req, res) => {
    const { from, to } = dateRange(req);
    const inRange = { $gte: from, $lte: to };

    const [totalUsers, newUsers, runsPerAlgorithm, ratings] = await Promise.all([
        db.User.countDocuments({ role: 'LEARNER' }),
        db.User.countDocuments({ role: 'LEARNER', created_at: inRange }),
        db.SimulationRun.aggregate([
            { $match: { started_at: inRange } },
            { $group: {
                _id: '$algorithm_id',
                runs: { $sum: 1 },
                completed: { $sum: { $cond: ['$reached_end', 1, 0] } },
            } },
            { $lookup: { from: 'algorithms', localField: '_id', foreignField: '_id', as: 'algorithm' } },
            { $unwind: '$algorithm' },
            { $lookup: { from: 'topics', localField: 'algorithm.topic_id', foreignField: '_id', as: 'topic' } },
            { $unwind: '$topic' },
            { $lookup: { from: 'courses', localField: 'topic.course_id', foreignField: '_id', as: 'course' } },
            { $unwind: '$course' },
            { $project: {
                algorithm_id: '$_id', _id: 0, name: '$algorithm.name', slug: '$algorithm.slug',
                course_id: '$course._id', course_code: '$course.code', runs: 1, completed: 1,
            } },
            { $sort: { runs: -1 } },
        ]),
        db.Feedback.aggregate([
            { $match: { type: 'RATING', created_at: inRange } },
            { $group: { _id: '$algorithm_id', average: { $avg: '$rating' }, count: { $sum: 1 } } },
        ]),
    ]);

    const ratingBy = new Map(ratings.map((r) => [String(r._id), r]));
    const perAlgorithm = runsPerAlgorithm.map((r) => ({
        ...r,
        completion_rate: r.runs ? r.completed / r.runs : 0,
        average_rating: ratingBy.get(String(r.algorithm_id))?.average ?? null,
        rating_count: ratingBy.get(String(r.algorithm_id))?.count ?? 0,
    }));

    const courseMap = new Map();
    for (const r of perAlgorithm) {
        const c = courseMap.get(r.course_code) ?? { course_code: r.course_code, runs: 0, completed: 0 };
        c.runs += r.runs;
        c.completed += r.completed;
        courseMap.set(r.course_code, c);
    }
    const perCourse = [...courseMap.values()].map((c) => ({ ...c, completion_rate: c.runs ? c.completed / c.runs : 0 }));

    res.json({
        range: { from, to },
        users: { total: totalUsers, new: newUsers },
        runs: {
            total: perAlgorithm.reduce((s, r) => s + r.runs, 0),
            per_course: perCourse,
            per_algorithm: perAlgorithm,
        },
    });
});

/* ---------- Audit log (ADM-9) ---------- */

router.get('/audit-logs', async (req, res) => {
    const filter = {};
    const action = qs(req.query.action);
    if (action) filter.action = action;
    const targetType = qs(req.query.target_type);
    if (targetType) filter.target_type = targetType;
    const adminId = qs(req.query.admin_id);
    if (adminId) filter.admin_id = assertObjectId(adminId, 'admin_id');
    if (qs(req.query.from) || qs(req.query.to)) {
        const { from, to } = dateRange(req);
        filter.created_at = { $gte: from, $lte: to };
    }
    const logs = await db.AuditLog.find(filter)
        .sort({ created_at: -1 })
        .limit(500)
        .populate('admin_id', 'full_name email')
        .lean();
    res.json({ logs });
});

export default router;
