import { db } from '../models/index.ts';

// ADM-9: record every administrative create/update/delete/suspend/activate action.
export function audit(req, action, targetType, targetId) {
    return db.AuditLog.create({
        admin_id: req.user._id,
        action,
        target_type: targetType,
        target_id: targetId,
        created_at: new Date(),
    });
}
