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

// Admin stats: runs over a date range.
simulationRunSchema.index({ started_at: 1 });
// Admin delete check (algorithm referenced by runs) and per-algorithm stats.
simulationRunSchema.index({ algorithm_id: 1 });
// A learner's runs (GET /me/runs, account deletion).
simulationRunSchema.index({ user_id: 1 });

export const SimulationRun = mongoose.models.SimulationRun || model<InferSchemaType<typeof simulationRunSchema>>('SimulationRun', simulationRunSchema);
