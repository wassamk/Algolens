import mongoose, {Schema,model} from "mongoose";
import type { InferSchemaType } from "mongoose";

export const topicSchema = new Schema({
    course_id: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    name: { type: String, required: true },
    display_order: { type: Number, required: true },
    is_published: { type: Boolean, required: true }
});

// CAT-7: published topics (visibleTopics).
topicSchema.index({ is_published: 1, course_id: 1 });
// Topics of a course in display order; admin delete check (course has topics).
topicSchema.index({ course_id: 1, display_order: 1 });

export const Topic = mongoose.models.Topic || model<InferSchemaType<typeof topicSchema>>('Topic', topicSchema);