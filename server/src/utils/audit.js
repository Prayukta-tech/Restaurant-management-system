import { auditLogs } from '../db/schema.js';

export async function logAudit(db, { userId = null, action, entity, details }) {
  await db.insert(auditLogs).values({
    userId,
    action,
    entity,
    details,
  });
}
