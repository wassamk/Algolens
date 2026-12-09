import mongoose, {Schema,model} from "mongoose";
import type { InferSchemaType } from "mongoose";

export const authTokenSchema = new Schema ({
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true }, 
    token_hash: { type: String, required: true, unique: true }, 
    type: { type: String, enum: ['VERIFY', 'RESET', 'REFRESH', 'TWO_FACTOR'], required: true },
    // TWO_FACTOR only: token_hash is the challenge handed to the client, code_hash the e-mailed code.
    purpose: { type: String, enum: ['LOGIN', 'DELETE'] },
    code_hash: { type: String },
    // REFRESH only: one id per sign-in, kept across rotations. Access tokens carry it as `sid`,
    // and a request is accepted only while the session still has a token row (SEC: logout in one
    // tab ends the session everywhere, not 15 minutes later).
    session_id: { type: String },
    attempts: { type: Number, default: 0 },
    expires_at: { type: Date, required: true },
    used_at: { type: Date }
})

// SRS 6.1: expired tokens are removed automatically.
authTokenSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 })
authTokenSchema.index({ session_id: 1 }, { sparse: true })

// A user's tokens of one type (revokeAllRefreshTokens, closing open VERIFY/RESET links, account deletion).
authTokenSchema.index({ user_id: 1, type: 1 })

export const AuthToken = mongoose.models.AuthToken || model<InferSchemaType<typeof authTokenSchema>>('AuthToken', authTokenSchema)