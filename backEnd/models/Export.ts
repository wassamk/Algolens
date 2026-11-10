import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

export const exportSchema = new Schema({
    _id: {
        type: Schema.Types.ObjectId,
        auto: true,
        alias: 'export_id'
    },
    user_id: {type: Schema.Types.ObjectId, ref: 'User', required: true},
    algorithm_id: {type: Schema.Types.ObjectId, ref: 'Algorithm', required: true},
    format: {type: String, enum: ['PNG', 'SVG', 'CSV', 'GIF'], required: true},
    step: {type: Number},
    created_at: {type: Date, required: true, default: Date.now}
})

export const Export = mongoose.models.Export || model<InferSchemaType<typeof exportSchema>>('Export', exportSchema);
