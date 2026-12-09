import mongoose, {Schema, model} from 'mongoose';
import type {InferSchemaType} from 'mongoose';


export const feedbackSchema = new Schema ({
    user_id: {type: Schema.Types.ObjectId, ref: 'User', required: true},
    algorithm_id: {type:Schema.Types.ObjectId, ref: 'Algorithm', required: true},
    type: { type: String, enum: ['RATING', 'BUG', 'SUGGESTION'], required: true },
    rating: { type: Number, min: 1, max: 5 }, 
    message: { type: String }, 
    status: { type: String, enum: ['OPEN', 'IN_REVIEW', 'RESOLVED'], required: true },
    created_at: { type: Date, required: true }
})


// Ratings of one algorithm (average rating, RATING upsert); admin delete check.
feedbackSchema.index({ algorithm_id: 1, type: 1 });
// A learner's own feedback, newest first (GET /me/feedback); anonymising on account deletion.
feedbackSchema.index({ user_id: 1, created_at: -1 });
// Admin feedback list / stats filtered by type over time.
feedbackSchema.index({ type: 1, created_at: 1 });

export const Feedback = mongoose.models.Feedback || model<InferSchemaType <typeof feedbackSchema>>('Feedback', feedbackSchema)