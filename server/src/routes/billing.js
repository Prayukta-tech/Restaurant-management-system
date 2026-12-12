import { and, desc, eq, sql } from 'drizzle-orm';
import { Router } from 'express';
import {
  diningTables,
  inventoryStock,
  menuItems,
  orderItems,
  orders,
  payments,
} from '../db/schema.js';
import { logAudit } from '../utils/audit.js';
import { ApiError, asyncHandler, parseId, roundMoney, toMoneyStr } from '../utils/http.js';
import { withLock } from '../utils/locks.js';
import { computeOrderTotals, fetchOrderById } from './orders.js';

const VALID_PAYMENT_MODES = new Set(['CASH', 'CARD', 'UPI']);

function generateInvoiceNumber(seq) {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `INV-${yyyy}-${mm}${dd}-${String(seq).padStart(3, '0')}`;
}

export function createBillingRouter(db, auth, io) {
  const router = Router();

  // GET /api/orders/:id/bill
  router.get(
    '/orders/:id/bill',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'CASHIER', 'WAITER', 'CUSTOMER'),
    asyncHandler(async (req, res) => {
      const orderId = parseId(req.params.id, 'order ID');
      const order = await fetchOrderById(db, orderId);
      if (!order) throw new ApiError(404, 'Order not found');
      if (req.user.role === 'CUSTOMER' && order.staffId !== req.user.userId) {
        throw new ApiError(403, 'Cannot view bill for another guest');
      }

      const paymentHistory = await db
        .select()
        .from(payments)
        .where(eq(payments.orderId, orderId))
        .orderBy(desc(payments.paymentId));

      res.json({
        restaurant: {
          name: 'The Grand Gourmet Restaurant',
          address: '42 Connaught Place, New Delhi 110001',
          gstin: '07AABCG8421K1Z5',
          phone: '+91-11-4000-8899',
        },
        order,
        payments: paymentHistory.map((p) => ({ ...p, amount: Number(p.amount) })),
      });
    })
  );

  // GET /api/payments
  router.get(
    '/payments',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'CASHIER'),
    asyncHandler(async (req, res) => {
      const rows = await db
        .select({
          paymentId: payments.paymentId,
          orderId: payments.orderId,
          invoiceNumber: payments.invoiceNumber,
          idempotencyKey: payments.idempotencyKey,
          amount: payments.amount,
          mode: payments.mode,
          status: payments.status,
          gatewayRef: payments.gatewayRef,
          paidAt: payments.paidAt,
          orderNumber: orders.orderNumber,
        })
        .from(payments)
        .innerJoin(orders, eq(payments.orderId, orders.orderId))
        .orderBy(desc(payments.paymentId));

      res.json(rows.map((r) => ({ ...r, amount: Number(r.amount) })));
    })
  );

  // POST /api/payments — Idempotent Payment Settlement + Automated Inventory Deduction
  router.post(
    '/payments',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'CASHIER', 'CUSTOMER'),
    asyncHandler(async (req, res) => {
      const orderId = parseId(req.body.orderId ?? req.body.order_id, 'order ID');
      const idempotencyKey = String(req.body.idempotencyKey || req.body.idempotency_key || '').trim();
      const mode = String(req.body.mode || 'UPI').toUpperCase();
      const simulateFailure = Boolean(req.body.simulateFailure);
      const releaseTableStatus =
        String(req.body.releaseTableStatus || 'AVAILABLE').toUpperCase() === 'CLEANING'
          ? 'CLEANING'
          : 'AVAILABLE';

      if (!idempotencyKey) {
        throw new ApiError(400, 'Unique idempotencyKey is required for payment processing');
      }
      if (!VALID_PAYMENT_MODES.has(mode)) {
        throw new ApiError(400, 'Invalid payment mode (CASH, CARD, or UPI)');
      }

      const outcome = await withLock(`pay:${idempotencyKey}`, async () =>
        withLock(`order:${orderId}`, async () => {
          return db.transaction(async (tx) => {
            // 1. Check idempotency key first
            const [existingByKey] = await tx
              .select()
              .from(payments)
              .where(eq(payments.idempotencyKey, idempotencyKey))
              .limit(1);

            if (existingByKey && existingByKey.status === 'SUCCESS') {
              return {
                idempotentReplay: true,
                payment: { ...existingByKey, amount: Number(existingByKey.amount) },
                orderId: existingByKey.orderId,
                updatedTable: null,
                lowStockAlerts: [],
              };
            }

            // 2. Lock and validate order
            const orderLock = await tx.execute(
              sql`SELECT * FROM orders WHERE order_id = ${orderId} FOR UPDATE`
            );
            const order = orderLock.rows?.[0];
            if (!order) throw new ApiError(404, 'Order not found');
            if (order.status === 'CANCELLED') {
              throw new ApiError(409, 'Cannot settle payment for a cancelled order');
            }
            if (order.status === 'PAID') {
              throw new ApiError(409, 'Order is already paid');
            }

            // 3. Recalculate discount & GST if cashier passed discount
            const itemRows = await tx
              .select({
                orderItemId: orderItems.orderItemId,
                itemId: orderItems.itemId,
                quantity: orderItems.quantity,
                unitPrice: orderItems.unitPrice,
                itemStatus: orderItems.itemStatus,
                taxRate: menuItems.taxRate,
                inventoryId: menuItems.inventoryId,
                stockUsagePerOrder: menuItems.stockUsagePerOrder,
              })
              .from(orderItems)
              .innerJoin(menuItems, eq(orderItems.itemId, menuItems.itemId))
              .where(eq(orderItems.orderId, orderId));

            let nextDiscount = Number(order.discount_amount ?? order.discountAmount ?? 0);
            if (req.body.discountPercent !== undefined) {
              const pct = Math.max(0, Math.min(100, Number(req.body.discountPercent)));
              const rawSubtotal = Number(order.subtotal);
              nextDiscount = roundMoney((rawSubtotal * pct) / 100);
            } else if (req.body.discountAmount !== undefined) {
              nextDiscount = Math.max(0, Number(req.body.discountAmount));
            }

            const totals = computeOrderTotals(itemRows, nextDiscount);
            const finalAmount = totals.totalAmount;

            // 4. Handle simulated payment gateway failure mode
            if (simulateFailure) {
              const failRef = `SIM-FAIL-${Date.now().toString(36).toUpperCase()}`;
              let failedPayment;
              if (existingByKey) {
                [failedPayment] = await tx
                  .update(payments)
                  .set({
                    amount: finalAmount,
                    mode,
                    status: 'FAILED',
                    gatewayRef: failRef,
                    paidAt: new Date(),
                  })
                  .where(eq(payments.paymentId, existingByKey.paymentId))
                  .returning();
              } else {
                [failedPayment] = await tx
                  .insert(payments)
                  .values({
                    orderId,
                    idempotencyKey,
                    amount: finalAmount,
                    mode,
                    status: 'FAILED',
                    gatewayRef: failRef,
                  })
                  .returning();
              }

              await logAudit(tx, {
                userId: req.user.userId,
                action: 'PAYMENT_FAILED',
                entity: 'PAYMENTS',
                details: `Gateway declined ${order.order_number} (${mode}) key=${idempotencyKey}`,
              });

              return {
                failed: true,
                payment: { ...failedPayment, amount: Number(failedPayment.amount) },
                orderId,
              };
            }

            // 5. Settle SUCCESS payment
            const seqRes = await tx.execute(
              sql`SELECT COUNT(*) + 1 AS next_seq FROM payments WHERE status = 'SUCCESS'`
            );
            const invoiceNumber = generateInvoiceNumber(Number(seqRes.rows?.[0]?.next_seq || 1));
            const gatewayRef = `${mode}-TXN-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;

            let savedPayment;
            if (existingByKey) {
              [savedPayment] = await tx
                .update(payments)
                .set({
                  invoiceNumber,
                  amount: finalAmount,
                  mode,
                  status: 'SUCCESS',
                  gatewayRef,
                  paidAt: new Date(),
                })
                .where(eq(payments.paymentId, existingByKey.paymentId))
                .returning();
            } else {
              [savedPayment] = await tx
                .insert(payments)
                .values({
                  orderId,
                  invoiceNumber,
                  idempotencyKey,
                  amount: finalAmount,
                  mode,
                  status: 'SUCCESS',
                  gatewayRef,
                })
                .returning();
            }

            await tx
              .update(orders)
              .set({
                status: 'PAID',
                ...totals,
              })
              .where(eq(orders.orderId, orderId));

            // Mark non-cancelled items as SERVED upon payment completion
            for (const item of itemRows) {
              if (item.itemStatus !== 'CANCELLED' && item.itemStatus !== 'SERVED') {
                await tx
                  .update(orderItems)
                  .set({ itemStatus: 'SERVED' })
                  .where(eq(orderItems.orderItemId, item.orderItemId));
              }
            }

            let updatedTable = null;
            const tableId = order.table_id ?? order.tableId;
            if (tableId) {
              [updatedTable] = await tx
                .update(diningTables)
                .set({ status: releaseTableStatus, updatedAt: new Date() })
                .where(eq(diningTables.tableId, Number(tableId)))
                .returning();
            }

            // 6. Automated Inventory Deduction & Low-Stock Detection
            const lowStockAlerts = [];
            for (const item of itemRows) {
              if (item.itemStatus === 'CANCELLED' || !item.inventoryId) continue;
              const deductAmount = roundMoney(Number(item.quantity) * Number(item.stockUsagePerOrder));
              if (deductAmount <= 0) continue;

              const [inv] = await tx
                .select()
                .from(inventoryStock)
                .where(eq(inventoryStock.inventoryId, item.inventoryId))
                .limit(1);

              if (inv) {
                const nextQty = Math.max(0, roundMoney(Number(inv.stockQuantity) - deductAmount));
                const [updatedInv] = await tx
                  .update(inventoryStock)
                  .set({ stockQuantity: toMoneyStr(nextQty), updatedAt: new Date() })
                  .where(eq(inventoryStock.inventoryId, inv.inventoryId))
                  .returning();

                if (Number(updatedInv.stockQuantity) <= Number(updatedInv.reorderLevel)) {
                  lowStockAlerts.push({
                    inventoryId: updatedInv.inventoryId,
                    itemName: updatedInv.itemName,
                    stockQuantity: Number(updatedInv.stockQuantity),
                    reorderLevel: Number(updatedInv.reorderLevel),
                    unit: updatedInv.unit,
                  });
                }
              }
            }

            await logAudit(tx, {
              userId: req.user.userId,
              action: 'PAYMENT_SETTLED',
              entity: 'PAYMENTS',
              details: `Settled ${order.order_number} (${invoiceNumber}) ₹${finalAmount} via ${mode}`,
            });

            return {
              idempotentReplay: false,
              failed: false,
              payment: { ...savedPayment, amount: Number(savedPayment.amount) },
              orderId,
              updatedTable,
              lowStockAlerts,
            };
          });
        })
      );

      if (outcome.failed) {
        return res.status(402).json({
          error: 'Simulated payment gateway failure. You can safely retry with the same idempotency key.',
          payment: outcome.payment,
        });
      }

      const hydratedOrder = await fetchOrderById(db, outcome.orderId);

      if (!outcome.idempotentReplay) {
        io.emit('PAYMENT_SETTLED', { payment: outcome.payment, order: hydratedOrder });
        io.emit('ORDER_UPDATED', hydratedOrder);
        if (outcome.updatedTable) {
          io.emit('TABLE_UPDATED', outcome.updatedTable);
        }
        if (outcome.lowStockAlerts.length > 0) {
          io.emit('LOW_STOCK_ALERT', outcome.lowStockAlerts);
        }
      }

      res.status(outcome.idempotentReplay ? 200 : 201).json({
        idempotentReplay: outcome.idempotentReplay,
        payment: outcome.payment,
        order: hydratedOrder,
        lowStockAlerts: outcome.lowStockAlerts,
      });
    })
  );

  return router;
}
