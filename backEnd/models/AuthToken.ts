import mongoose, {Schema,model} from "mongoose";
import type { InferSchemaType } from "mongoose";

export const authTokenSchema = new Schema ({
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true }, 
    token_hash: { type: String, required: true, unique: true }, 
    type: { type: String, enum: ['VERIFY', 'RESET', 'REFRESH'], required: true },
    expires_at: { type: Date, required: true },
    used_at: { type: Date }
})

// SRS 6.1: expired tokens are removed automatically.
authTokenSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 })

export const AuthToken = mongoose.models.AuthToken || model<InferSchemaType<typeof authTokenSchema>>('AuthToken', authTokenSchema)