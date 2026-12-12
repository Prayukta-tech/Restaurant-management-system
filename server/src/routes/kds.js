import { asc, desc, eq, inArray } from 'drizzle-orm';
import { Router } from 'express';
import { customers, diningTables, orderItems, orders, usersMaster } from '../db/schema.js';
import { logAudit } from '../utils/audit.js';
import { ApiError, asyncHandler, parseId } from '../utils/http.js';
import { fetchOrderById, hydrateOrders } from './orders.js';

export function createKdsRouter(db, auth, io) {
  const router = Router();

  // GET /api/kds/tickets
  router.get(
    '/tickets',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'KITCHEN', 'WAITER'),
    asyncHandler(async (req, res) => {
      const rows = await db
        .select({
          orderId: orders.orderId,
          orderNumber: orders.orderNumber,
          customerId: orders.customerId,
          tableId: orders.tableId,
          staffId: orders.staffId,
          orderType: orders.orderType,
          orderDatetime: orders.orderDatetime,
          status: orders.status,
          subtotal: orders.subtotal,
          discountAmount: orders.discountAmount,
          cgstAmount: orders.cgstAmount,
          sgstAmount: orders.sgstAmount,
          totalAmount: orders.totalAmount,
          tableNumber: diningTables.tableNumber,
          section: diningTables.section,
          customerName: customers.name,
          customerPhone: customers.phone,
          staffName: usersMaster.name,
        })
        .from(orders)
        .leftJoin(diningTables, eq(orders.tableId, diningTables.tableId))
        .leftJoin(customers, eq(orders.customerId, customers.customerId))
        .leftJoin(usersMaster, eq(orders.staffId, usersMaster.userId))
        .where(inArray(orders.status, ['CONFIRMED', 'PREPARING', 'READY']))
        .orderBy(asc(orders.orderDatetime));

      res.json(await hydrateOrders(db, rows));
    })
  );

  // PATCH /api/kds/tickets/:orderId/bump
  router.patch(
    '/tickets/:orderId/bump',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'KITCHEN', 'WAITER'),
    asyncHandler(async (req, res) => {
      const orderId = parseId(req.params.orderId, 'order ID');

      const nextStatus = await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.orderId, orderId))
          .limit(1);

        if (!order) throw new ApiError(404, 'Kitchen ticket not found');
        if (['PAID', 'CANCELLED', 'SERVED'].includes(order.status)) {
          throw new ApiError(409, `Ticket already ${order.status}`);
        }

        let targetOrderStatus;
        let targetItemStatus;
        if (order.status === 'CONFIRMED') {
          targetOrderStatus = 'PREPARING';
          targetItemStatus = 'COOKING';
        } else if (order.status === 'PREPARING') {
          targetOrderStatus = 'READY';
          targetItemStatus = 'READY';
        } else {
          targetOrderStatus = 'SERVED';
          targetItemStatus = 'SERVED';
        }

        await tx
          .update(orders)
          .set({ status: targetOrderStatus })
          .where(eq(orders.orderId, orderId));

        const items = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, orderId));

        for (const item of items) {
          if (item.itemStatus !== 'CANCELLED' && item.itemStatus !== 'SERVED') {
            await tx
              .update(orderItems)
              .set({ itemStatus: targetItemStatus })
              .where(eq(orderItems.orderItemId, item.orderItemId));
          }
        }

        await logAudit(tx, {
          userId: req.user.userId,
          action: 'KDS_BUMP',
          entity: 'ORDERS',
          details: `KDS bumped ${order.orderNumber} to ${targetOrderStatus}`,
        });

        return targetOrderStatus;
      });

      const hydrated = await fetchOrderById(db, orderId);
      io.emit('ORDER_UPDATED', hydrated);
      if (nextStatus === 'READY') io.emit('ORDER_READY', hydrated);
      res.json(hydrated);
    })
  );

  return router;
}
