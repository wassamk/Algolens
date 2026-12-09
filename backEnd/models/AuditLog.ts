import mongoose, {Schema, model} from "mongoose";
import type { InferSchemaType } from "mongoose";

export const auditLogSchema = new Schema({
    log_id: {type: Number, requied: true},
    admin_id: { type: Schema.Types.ObjectId, ref: 'User', required: true }, 
    action: { type: String, required: true },
    target_type: { type: String, required: true },
    target_id: { type: Schema.Types.ObjectId, required: true },
    created_at: { type: Date, required: true }
});


// Admin audit log list, newest first.
auditLogSchema.index({ created_at: -1 });

export const AuditLog = mongoose.models.AuditLog || model<InferSchemaType<typeof auditLogSchema>>('AuditLog', auditLogSchema);