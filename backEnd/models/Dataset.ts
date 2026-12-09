import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";


export const datasetSchema = new Schema ({
    owner_id : {type: Schema.Types.ObjectId, ref: 'User'},
    name: {type: String, required: true},
    file_ref: {type: Schema.Types.ObjectId, required: true},
    row_count: {type: Number, required: true},
    columns: {type: [String], required: true},
    uploaded_at: { type: Date, required: true }
})


// Built-in (owner_id null) and a learner's datasets by name; BR-8 upload count; account deletion.
datasetSchema.index({ owner_id: 1, name: 1 });

export const Dataset = mongoose.models.Dataset || model<InferSchemaType<typeof datasetSchema>>('Dataset', datasetSchema)

