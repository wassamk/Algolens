import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

// Short-lived values, with Better Auth's field names, written by Better Auth (lib/betterAuth.js)
// and by lib/auth.js: password reset tokens (`reset-password:<token>`), login challenges
// (`2fa-…`, `2fa-otp-…`, `2fa-attempts-…`) and account deletion codes
// (`code:DELETE:<user id>:<challenge hash>`). Values that hold a secret store only a hash of it.
// Better Auth creates its own index on `identifier`.
export const verificationSchema = new Schema ({
    identifier: { type: String, required: true },
    value: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true }
}, { collection: 'verifications' })

// SRS 6.1: expired values are removed automatically.
verificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const Verification = mongoose.models.Verification || model<InferSchemaType<typeof verificationSchema>>('Verification', verificationSchema)
