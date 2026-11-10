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


export const Feedback = mongoose.models.Feedback || model<InferSchemaType <typeof feedbackSchema>>('Feedback', feedbackSchema)