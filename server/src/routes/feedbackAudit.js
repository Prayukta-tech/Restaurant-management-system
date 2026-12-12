import { desc, eq } from 'drizzle-orm';
import { Router } from 'express';
import { auditLogs, customers, feedback, orders, usersMaster } from '../db/schema.js';
import { ApiError, asyncHandler, parseId } from '../utils/http.js';

export function createFeedbackAuditRouter(db, auth) {
  const router = Router();

  // GET /api/feedback
  router.get(
    '/feedback',
    asyncHandler(async (req, res) => {
      const rows = await db
        .select({
          feedbackId: feedback.feedbackId,
          orderId: feedback.orderId,
          customerId: feedback.customerId,
          rating: feedback.rating,
          comment: feedback.comment,
          createdAt: feedback.createdAt,
          customerName: customers.name,
          orderNumber: orders.orderNumber,
        })
        .from(feedback)
        .leftJoin(customers, eq(feedback.customerId, customers.customerId))
        .leftJoin(orders, eq(feedback.orderId, orders.orderId))
        .orderBy(desc(feedback.feedbackId));

      res.json(rows);
    })
  );

  // POST /api/feedback
  router.post(
    '/feedback',
    auth.requireAuth,
    asyncHandler(async (req, res) => {
      const rating = Number(req.body.rating);
      const comment = String(req.body.comment || '').trim();
      const orderId = req.body.orderId ? parseId(req.body.orderId, 'order ID') : null;

      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw new ApiError(400, 'Rating must be an integer between 1 and 5');
      }

      const [created] = await db
        .insert(feedback)
        .values({
          orderId,
          customerId: null,
          rating,
          comment,
        })
        .returning();

      res.status(201).json(created);
    })
  );

  // GET /api/audit-logs (ADMIN, MANAGER)
  router.get(
    '/audit-logs',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const rows = await db
        .select({
          logId: auditLogs.logId,
          userId: auditLogs.userId,
          action: auditLogs.action,
          entity: auditLogs.entity,
          details: auditLogs.details,
          timestamp: auditLogs.timestamp,
          username: usersMaster.username,
          userRole: usersMaster.role,
        })
        .from(auditLogs)
        .leftJoin(usersMaster, eq(auditLogs.userId, usersMaster.userId))
        .orderBy(desc(auditLogs.logId))
        .limit(150);

      res.json(rows);
    })
  );

  return router;
}
