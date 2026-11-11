import { db } from '../models/index.ts';
import { HttpError, notFound } from './http.js';

// CAT-7: an algorithm is visible only if it, its topic and its course are all published.
export async function visibleTopicIds() {
    const courses = await db.Course.find({ is_published: true }, '_id');
    const topics = await db.Topic.find({ is_published: true, course_id: { $in: courses.map((c) => c._id) } }, '_id');
    return topics.map((t) => t._id);
}

export async function findVisibleAlgorithm(slugOrId) {
    const topicIds = await visibleTopicIds();
    const query = { is_published: true, topic_id: { $in: topicIds } };
    const algo = await db.Algorithm.findOne(
        /^[a-f0-9]{24}$/i.test(slugOrId) ? { ...query, _id: slugOrId } : { ...query, slug: slugOrId }
    );
    if (!algo) throw notFound('Algorithm');
    return algo;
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
export async function requireVisibleAlgorithmId(id) {
    return (await findVisibleAlgorithm(String(id)))._id;
}
