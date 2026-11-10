import { db } from '../models/index.ts';
import { notFound } from './http.js';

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

// Accepts an algorithm id from a request body and checks it is visible to learners.
export async function requireVisibleAlgorithmId(id) {
    return (await findVisibleAlgorithm(String(id)))._id;
}
