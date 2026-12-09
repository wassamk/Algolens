import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";


export const presetExampleSchema = new Schema({
    _id:{
        type: Schema.Types.ObjectId,
        auto: true,
        alias: 'preset_id'
    },
    algorithm_id:{
        type: Schema.Types.ObjectId,
        ref: 'Algorithm',
        required: true
    },
    title: {type: String, required: true},
    input_data: {type: Schema.Types.Mixed, required: true},
    parameter_values: {type: Schema.Types.Mixed, required: true},
    expected_output: {type: Schema.Types.Mixed}
})

// Presets of one algorithm (GET /algorithms/:slug/presets).
presetExampleSchema.index({ algorithm_id: 1 });

export const PresetExample = mongoose.models.PresetExample || model<InferSchemaType<typeof presetExampleSchema>>('PresetExample', presetExampleSchema);

