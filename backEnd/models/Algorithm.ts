import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";


export const algorithmSchema = new Schema({
    topic_id: { type: Schema.Types.ObjectId, ref: 'Topic', required: true }, 
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true }, 
    summary: { type: String, required: true },
    pseudocode: { type: String, required: true },
    time_best: { type: String, required: true },
    time_average: { type: String, required: true },
    time_worst: { type: String, required: true },
    space_complexity: { type: String, required: true },
    difficulty: { type: String, enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'], required: true },
    max_input_size: { type: Number, required: true },
    is_published: { type: Boolean, required: true },
    // Accounts are paid: guests (not logged in) may open only algorithms marked here, with presets only.
    guest_access: { type: Boolean, required: true, default: false }
});

// Catalogue listing: published algorithms of visible topics, sorted by name; admin delete check (topic has algorithms).
algorithmSchema.index({ topic_id: 1, is_published: 1, name: 1 });

export const Algorithm = mongoose.models.Algorithm || model<InferSchemaType<typeof algorithmSchema>>('Algorithm', algorithmSchema)