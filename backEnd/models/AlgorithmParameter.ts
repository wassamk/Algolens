import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

export const algorithmParameterSchema = new Schema({
    algorithm_id: { type: Schema.Types.ObjectId, ref: 'Algorithm', required: true },
    name: { type: String, required: true },
    data_type: { type: String, required: true },
    default_value: { type: Schema.Types.Mixed, required: true },
    min_value: { type: Number }, 
    max_value: { type: Number }, 
    options: { type: [String] }  
});


// Parameters of one algorithm (GET /algorithms/:slug).
algorithmParameterSchema.index({ algorithm_id: 1 });

export const AlgorithmParameter = mongoose.models.AlgorithmParameter || model<InferSchemaType<typeof algorithmParameterSchema>>('AlgorithmParameter', algorithmParameterSchema )