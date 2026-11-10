import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

export const userSchema = new Schema ({
    full_name: { type: String, required: true },
    email: { type: String, required: true, unique: true }, 
    password_hash: { type: String, required: true },
    role: { type: String, enum: ['LEARNER', 'ADMIN'], required: true },
    is_verified: { type: Boolean, required: true },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], required: true },
    locked_until: { type: Date },
    failed_login_attempts: { type: Number, default: 0 },
    theme: { type: String, enum: ['LIGHT', 'DARK', 'SYSTEM'], default: 'SYSTEM' },
    animation_speed: { type: Number, enum: [0.25, 0.5, 1, 1.5, 2, 4], default: 1 },
    created_at: { type: Date, required: true }
})

export const User = mongoose.models.User || model<InferSchemaType<typeof userSchema>>('User',userSchema)