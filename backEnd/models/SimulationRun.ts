import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

export const simulationRunSchema = new Schema({
    _id: {
        type: Schema.Types.ObjectId,
        auto: true,
        alias: 'run_id'
    },
    user_id: {type: Schema.Types.ObjectId, ref: 'User', required: true},
    algorithm_id: {type: Schema.Types.ObjectId, ref: 'Algorithm', required: true},
    input_size: {type: Number, required: true},
    total_steps: {type: Number, required: true},
    steps_viewed: {type: Number, required: true, default: 0},
    reached_end: {type: Boolean, required: true, default: false},
    started_at: {type: Date, required: true, default: Date.now}
})

export const SimulationRun = mongoose.models.SimulationRun || model<InferSchemaType<typeof simulationRunSchema>>('SimulationRun', simulationRunSchema);
