import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

// Authenticator-app (TOTP) secret and backup codes of Better Auth's twoFactor plugin
// (lib/betterAuth.js), with its field names. AlgoLens uses e-mailed codes only, so no rows are
// written today; the collection exists so TOTP can be offered later without a schema change.
export const twoFactorSchema = new Schema ({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    secret: { type: String, required: true },          // encrypted with BETTER_AUTH_SECRET
    backupCodes: { type: String, required: true },     // encrypted
    verified: { type: Boolean, default: true },
    failedVerificationCount: { type: Number, default: 0 },
    lockedUntil: { type: Date }
}, { collection: 'twofactors' })

export const TwoFactor = mongoose.models.TwoFactor || model<InferSchemaType<typeof twoFactorSchema>>('TwoFactor', twoFactorSchema)
