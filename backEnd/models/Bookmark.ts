import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

export const bookmarkSchema = new Schema ({
    user_id: {type: Schema.Types.ObjectId, ref: 'User', required: true},
    algorithm_id: {type: Schema.Types.ObjectId, ref: 'Algorithm', required: true},
    created_at: {type: Date, required: true}
})

bookmarkSchema.index({ user_id: 1, algorithm_id:1 }, {unique: true})

export const Bookmark = mongoose.models.Bookmark || model<InferSchemaType <typeof bookmarkSchema>>('Bookmark', bookmarkSchema)


