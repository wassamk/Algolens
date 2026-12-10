import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

// Better Auth reads and writes this collection too (lib/betterAuth.js maps its user model onto
// `users`): keep the two field maps in step. Passwords and the Google link live in `accounts`.
export const userSchema = new Schema ({
    full_name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    is_verified: { type: Boolean, required: true },
    image: { type: String },                                // profile picture from Google, if any
    role: { type: String, enum: ['LEARNER', 'ADMIN'], required: true },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], required: true },
    two_factor_enabled: { type: Boolean, default: true },   // SEC: on for every account
    locked_until: { type: Date },
    failed_login_attempts: { type: Number, default: 0 },
    theme: { type: String, enum: ['LIGHT', 'DARK', 'SYSTEM'], default: 'SYSTEM' },
    animation_speed: { type: Number, enum: [0.25, 0.5, 1, 1.5, 2, 4], default: 1 },
    created_at: { type: Date, required: true },
    updated_at: { type: Date }
})

// Admin user list / stats filtered by role over time.
userSchema.index({ role: 1, created_at: 1 })

export const User = mongoose.models.User || model<InferSchemaType<typeof userSchema>>('User',userSchema)
