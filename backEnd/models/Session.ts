import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

// A sign-in session, written by Better Auth (lib/betterAuth.js), with Better Auth's field names.
// The browser holds `token` in a signed HTTP-only cookie; deleting the row ends the session on
// the next request. Better Auth creates its own indexes on `token` (unique) and `userId`.
export const sessionSchema = new Schema ({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    token: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    ipAddress: { type: String },
    userAgent: { type: String },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true }
}, { collection: 'sessions' })

// SRS 6.1: expired sessions are removed automatically.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const Session = mongoose.models.Session || model<InferSchemaType<typeof sessionSchema>>('Session', sessionSchema)
