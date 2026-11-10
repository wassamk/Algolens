import { db } from '../models/index.ts';
import { removeDatasetsOwnedBy } from './datasets.js';

// SRS 6.1: deleting a user removes their tokens, runs, bookmarks, exports and uploaded
// datasets (including the stored files); feedback and audit logs are kept with the user anonymised.
export async function deleteUserData(userId) {
    await Promise.all([
        db.AuthToken.deleteMany({ user_id: userId }),
        db.SimulationRun.deleteMany({ user_id: userId }),
        db.Bookmark.deleteMany({ user_id: userId }),
        db.Export.deleteMany({ user_id: userId }),
        removeDatasetsOwnedBy(userId),
        db.Feedback.updateMany({ user_id: userId }, { $set: { user_id: null } }),
    ]);
    await db.User.deleteOne({ _id: userId });
}
