import mongoose from 'mongoose';
import { db } from '../models/index.ts';
import { HttpError, notFound } from './http.js';

/*
 * CAT-7: an algorithm is visible only if it, its topic and its course are all published.
 * Each check below is one aggregation (a $lookup join) instead of a query per collection.
 */

// Published topics whose course is published, each with { _id, code, name } of its course.
export async function visibleTopics() {
    return db.Topic.aggregate([
        { $match: { is_published: true } },
        {
            $lookup: {
                from: db.Course.collection.name,
                let: { cid: '$course_id' },
                pipeline: [
                    { $match: { $expr: { $eq: ['$_id', '$$cid'] }, is_published: true } },
                    { $project: { code: 1, name: 1 } },
                ],
                as: 'course',
            },
        },
        { $unwind: '$course' },
        { $project: { _id: 1, course_id: 1, name: 1, course: 1 } },
    ]);
}

export async function visibleTopicIds() {
    return (await visibleTopics()).map((t) => t._id);
}

// One pipeline: the algorithm (by id or slug) joined with its published topic and published course.
async function loadVisible(slugOrId) {
    const key = String(slugOrId);
    const match = { is_published: true };
    if (/^[a-f0-9]{24}$/i.test(key)) match._id = new mongoose.Types.ObjectId(key);
    else match.slug = key;

    const [row] = await db.Algorithm.aggregate([
        { $match: match },
        { $limit: 1 },
        {
            $lookup: {
                from: db.Topic.collection.name,
                let: { tid: '$topic_id' },
                pipeline: [
                    { $match: { $expr: { $eq: ['$_id', '$$tid'] }, is_published: true } },
                    {
                        $lookup: {
                            from: db.Course.collection.name,
                            let: { cid: '$course_id' },
                            pipeline: [{ $match: { $expr: { $eq: ['$_id', '$$cid'] }, is_published: true } }],
                            as: '__course',
                        },
                    },
                    { $unwind: '$__course' },
                ],
                as: '__topic',
            },
        },
        { $unwind: '$__topic' },
    ]);
    if (!row) throw notFound('Algorithm');

    const { __topic: topicRow, ...algorithm } = row;
    const { __course: course, ...topic } = topicRow;
    // Aggregation skips schema defaults; match what doc.toObject() used to return.
    if (algorithm.guest_access === undefined) algorithm.guest_access = false;
    return { algorithm, topic, course };
}

// Returns the plain algorithm object (no joined fields).
export async function findVisibleAlgorithm(slugOrId) {
    return (await loadVisible(slugOrId)).algorithm;
}

// Returns { algorithm, topic, course } with the full topic and course documents.
export async function findVisibleAlgorithmWithContext(slugOrId) {
    return loadVisible(slugOrId);
}

/*
 * Guest access. Accounts are paid, so a guest (no logged-in user) may browse the whole catalogue
 * but open only algorithms with guest_access, and only with their preset examples: guests get no
 * parameter definitions, so custom input is an account feature. Logged-in users have full access.
 */
export const isGuest = (req) => !req.user;

export const isLockedFor = (req, algo) => isGuest(req) && !algo.guest_access;

export function assertCanOpen(req, algo) {
    if (isLockedFor(req, algo)) {
        throw new HttpError(401, 'ACCOUNT_REQUIRED', 'Log in with an AlgoLens account to open this algorithm');
    }
}

// Accepts an algorithm id from a request body and checks it is visible to learners.
export async function requireVisibleAlgorithm(id) {
    return findVisibleAlgorithm(String(id));
}

export async function requireVisibleAlgorithmId(id) {
    return (await requireVisibleAlgorithm(id))._id;
}
