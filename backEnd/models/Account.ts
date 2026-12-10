import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

// One way of signing in to a user, written by Better Auth (lib/betterAuth.js), with Better
// Auth's field names: providerId 'credential' holds the bcrypt password hash, 'google' holds
// Google's "sub" claim in accountId. Better Auth creates its own index on `userId`.
export const accountSchema = new Schema ({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    providerId: { type: String, required: true },       // 'credential' | 'google'
    accountId: { type: String, required: true },        // provider's user id (the user's own id for 'credential')
    password: { type: String },                         // bcrypt hash, credential accounts only
    accessToken: { type: String },
    refreshToken: { type: String },
    idToken: { type: String },
    accessTokenExpiresAt: { type: Date },
    refreshTokenExpiresAt: { type: Date },
    scope: { type: String },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true }
}, { collection: 'accounts' })

export const Account = mongoose.models.Account || model<InferSchemaType<typeof accountSchema>>('Account', accountSchema)
