import express from 'express';
import mongoose from 'mongoose';
import { db } from '../models/index.ts';
import { optionalAuth } from '../middleware/auth.js';
import { qs, escapeRegex, badRequest } from '../lib/http.js';
import {
    visibleTopics, findVisibleAlgorithm, findVisibleAlgorithmWithContext, assertCanOpen, isGuest, isLockedFor,
} from '../lib/catalogue.js';

const router = express.Router();
router.use(optionalAuth);

const DIFFICULTIES = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

// CAT-1: published courses in admin order, with published topics and algorithm counts.
router.get('/courses', async (req, res) => {
    const [courses, publishedTopics] = await Promise.all([
        db.Course.find({ is_published: true }).sort({ display_order: 1 }).lean(),
        db.Topic.find({ is_published: true }).sort({ display_order: 1 }).lean(),
    ]);
    // Group published topics under their published course, keeping display order.
    const topicsBy = new Map(courses.map((c) => [String(c._id), []]));
    const topics = [];
    for (const t of publishedTopics) {
        const list = topicsBy.get(String(t.course_id));
        if (!list) continue; // its course is not published
        list.push(t);
        topics.push(t);
    }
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
            topics: topicsBy.get(String(c._id)).map((t) => ({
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

    // Validate before touching the database (same precedence as before: topic, then difficulty).
    if (topic && !mongoose.isValidObjectId(topic)) throw badRequest('Invalid topic', { topic: 'Must be a valid id' });
    if (difficulty && !DIFFICULTIES.includes(difficulty)) {
        throw badRequest('Invalid difficulty', { difficulty: `One of ${DIFFICULTIES.join(', ')}` });
    }

    const [topics, bms] = await Promise.all([
        visibleTopics(),
        req.user ? db.Bookmark.find({ user_id: req.user._id }, 'algorithm_id').lean() : [],
    ]);

    let candidates = topics;
    if (course) {
        // A course id (cast the way Mongoose casts it) or a course code (codes are unique).
        if (mongoose.isValidObjectId(course)) {
            const id = String(new mongoose.Types.ObjectId(course));
            candidates = candidates.filter((t) => String(t.course_id) === id);
        } else {
            candidates = candidates.filter((t) => t.course.code === course);
        }
    }
    if (topic) candidates = candidates.filter((t) => String(t._id) === topic);

    const filter = { is_published: true, topic_id: { $in: candidates.map((t) => t._id) } };
    if (difficulty) filter.difficulty = difficulty;

    if (q) {
        // Topics matched by their own name or their course's name or code. Only visible topics
        // matter, because topic_id is already limited to visible topics above.
        const local = new RegExp(escapeRegex(q), 'iu');
        const matchingTopicIds = topics
            .filter((t) => local.test(t.course.name) || local.test(t.course.code) || local.test(t.name))
            .map((t) => t._id);
        const rx = new RegExp(escapeRegex(q), 'i');
        filter.$or = [
            { name: rx }, { slug: rx }, { summary: rx },
            { topic_id: { $in: matchingTopicIds } },
        ];
    }

    const bookmarkedIds = new Set(bms.map((b) => String(b.algorithm_id)));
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
    const { algorithm: algo, topic, course } = await findVisibleAlgorithmWithContext(req.params.slug);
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

    res.json({
        algorithm: algo,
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
