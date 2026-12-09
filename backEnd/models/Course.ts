import mongoose, {Schema, model} from 'mongoose';
import type { InferSchemaType } from 'mongoose';


export const courseSchema = new Schema({
   
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    display_order: { type: Number, required: true },
    is_published: { type: Boolean, required: true, default: false },
});


// Catalogue: published courses in display order (GET /courses, visibleTopics $lookup).
courseSchema.index({ is_published: 1, display_order: 1 });

export const Course = mongoose.models.Course || model<InferSchemaType<typeof courseSchema>>('Course', courseSchema);
