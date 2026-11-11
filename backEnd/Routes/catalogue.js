import express from 'express';
import mongoose from 'mongoose';
import { db } from '../models/index.ts';
import { optionalAuth } from '../middleware/auth.js';
import { qs, escapeRegex, badRequest } from '../lib/http.js';
import { visibleTopicIds, findVisibleAlgorithm, assertCanOpen, isGuest, isLockedFor } from '../lib/catalogue.js';

const router = express.Router();
router.use(optionalAuth);

const DIFFICULTIES = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

// CAT-1: published courses in admin order, with published topics and algorithm counts.
router.get('/courses', async (req, res) => {
    const courses = await db.Course.find({ is_published: true }).sort({ display_order: 1 }).lean();
    const topics = await db.Topic.find({ is_published: true, course_id: { $in: courses.map((c) => c._id) } })
        .sort({ display_order: 1 }).lean();
    const counts = await db.Algorithm.aggregate([
        { $match: { is_published: true, topic_id: { $in: topics.map((t) => t._id) } } },
        { $group: {
            _id: '$topic_id',
            count: { $sum: 1 },
            guest: { $sum: { $cond: ['$guest_access', 1, 0] } },
        } },
    ]);
    const countBy = new Map(counts.map((c) => [String(c._id), c]));
    res.json({
        courses: courses.map((c) => ({
            ...c,
            topics: topics
                .filter((t) => String(t.course_id) === String(c._id))
                .map((t) => ({
                    ...t,
                    algorithm_count: countBy.get(String(t._id))?.count ?? 0,
                    // how many of them a guest can open (accounts are paid)
                    guest_algorithm_count: countBy.get(String(t._id))?.guest ?? 0,
                })),
        })),
    });
});

// CAT-2, CAT-3, CAT-6: search and filter algorithms.
//   ?q=keyword  ?course=<code|id>  ?topic=<id>  ?difficulty=BEGINNER  ?bookmarked=true
router.get('/algorithms', async (req, res) => {
    const q = qs(req.query.q)?.trim();
    const course = qs(req.query.course);
    const topic = qs(req.query.topic);
    const difficulty = qs(req.query.difficulty)?.toUpperCase();
    const bookmarked = qs(req.query.bookmarked) === 'true';

    let topicIds = await visibleTopicIds();

    if (course) {
        const c = await db.Course.findOne(mongoose.isValidObjectId(course) ? { _id: course } : { code: course });
        topicIds = c ? (await db.Topic.find({ course_id: c._id, _id: { $in: topicIds } }, '_id')).map((t) => t._id) : [];
    }
    if (topic) {
        if (!mongoose.isValidObjectId(topic)) throw badRequest('Invalid topic', { topic: 'Must be a valid id' });
        topicIds = topicIds.filter((id) => String(id) === topic);
    }

    const filter = { is_published: true, topic_id: { $in: topicIds } };

    if (difficulty) {
        if (!DIFFICULTIES.includes(difficulty)) throw badRequest('Invalid difficulty', { difficulty: `One of ${DIFFICULTIES.join(', ')}` });
        filter.difficulty = difficulty;
    }

    if (q) {
        const rx = new RegExp(escapeRegex(q), 'i');
        const matchingCourses = await db.Course.find({ $or: [{ name: rx }, { code: rx }] }, '_id');
        const matchingTopics = await db.Topic.find(
            { $or: [{ name: rx }, { course_id: { $in: matchingCourses.map((c) => c._id) } }] }, '_id'
        );
        filter.$or = [
            { name: rx }, { slug: rx }, { summary: rx },
            { topic_id: { $in: matchingTopics.map((t) => t._id) } },
        ];
    }

    let bookmarkedIds = new Set();
    if (req.user) {
        const bms = await db.Bookmark.find({ user_id: req.user._id }, 'algorithm_id');
        bookmarkedIds = new Set(bms.map((b) => String(b.algorithm_id)));
    }
    if (bookmarked) {
        filter._id = { $in: [...bookmarkedIds] };
    }

    // ?guest=true lists only what a guest can open (useful for a "free to try" filter).
    if (qs(req.query.guest) === 'true') filter.guest_access = true;

    const algorithms = await db.Algorithm.find(filter, '-pseudocode').sort({ name: 1 }).lean();
    res.json({
        // Guests still see every algorithm in the list, marked is_locked when it needs an account.
        algorithms: algorithms.map((a) => ({
            ...a,
            is_bookmarked: bookmarkedIds.has(String(a._id)),
            is_locked: isLockedFor(req, a),
        })),
    });
});

// CAT-4, CAT-5, CAT-8, FBK-3: algorithm workspace data by slug.
// Guests: only guest_access algorithms (401 ACCOUNT_REQUIRED otherwise), and no parameter
// definitions, so they can only run the preset examples.
router.get('/algorithms/:slug', async (req, res) => {
    const algo = await findVisibleAlgorithm(req.params.slug);
    assertCanOpen(req, algo);
    const guest = isGuest(req);
    const [parameters, presets, ratingStats, bookmark] = await Promise.all([
        guest ? [] : db.AlgorithmParameter.find({ algorithm_id: algo._id }).lean(),
        db.PresetExample.find({ algorithm_id: algo._id }, '-expected_output').lean(),
        db.Feedback.aggregate([
            { $match: { algorithm_id: algo._id, type: 'RATING' } },
            { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
        ]),
        req.user ? db.Bookmark.exists({ user_id: req.user._id, algorithm_id: algo._id }) : null,
    ]);
    const topic = await db.Topic.findById(algo.topic_id).lean();
    const course = topic && await db.Course.findById(topic.course_id).lean();

    res.json({
        algorithm: algo.toObject(),
        topic,
        course,
        parameters,
        presets,
        rating: {
            average: ratingStats[0] ? Math.round(ratingStats[0].average * 10) / 10 : null,
            count: ratingStats[0]?.count ?? 0,
        },
        is_bookmarked: Boolean(bookmark),
        access: { guest, custom_input: !guest },
    });
});

router.get('/algorithms/:slug/presets', async (req, res) => {
    const algo = await findVisibleAlgorithm(req.params.slug);
    assertCanOpen(req, algo);
    res.json({ presets: await db.PresetExample.find({ algorithm_id: algo._id }, '-expected_output').lean() });
});

export default router;
