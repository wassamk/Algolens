import mongoose, {Schema,model} from "mongoose";
import type { InferSchemaType } from "mongoose";

export const topicSchema = new Schema({
    course_id: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    name: { type: String, required: true },
    display_order: { type: Number, required: true },
    is_published: { type: Boolean, required: true }
});

export const Topic = mongoose.models.Topic || model<InferSchemaType<typeof topicSchema>>('Topic', topicSchema);