import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { Router } from 'express';
import {
  customers,
  diningTables,
  menuItems,
  orderItems,
  orders,
  payments,
  usersMaster,
} from '../db/schema.js';
import { logAudit } from '../utils/audit.js';
import { ApiError, asyncHandler, parseId, roundMoney, toMoneyStr } from '../utils/http.js';
import { withLock } from '../utils/locks.js';

const VALID_ORDER_TYPES = new Set(['DINE_IN', 'TAKEAWAY']);
const VALID_ORDER_STATUSES = new Set([
  'DRAFT',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'SERVED',
  'PAID',
  'CANCELLED',
]);

const ITEM_TRANSITIONS = {
  QUEUED: new Set(['COOKING', 'READY', 'CANCELLED']),
  COOKING: new Set(['READY', 'CANCELLED']),
  READY: new Set(['SERVED']),
  SERVED: new Set([]),
  CANCELLED: new Set([]),
};

export function computeOrderTotals(lineItems, discountAmount = 0) {
  let subtotal = 0;
  let totalTax = 0;

  for (const line of lineItems) {
    if (line.itemStatus === 'CANCELLED') continue;
    subtotal += Number(line.unitPrice) * Number(line.quantity);
  }
  subtotal = roundMoney(subtotal);
  const clampedDiscount = roundMoney(Math.min(Math.max(0, Number(discountAmount || 0)), subtotal));
  const net = roundMoney(subtotal - clampedDiscount);

  // Compute tax using item tax rates proportionally after discount
  if (subtotal > 0 && net > 0) {
    const discountFactor = net / subtotal;
    for (const line of lineItems) {
      if (line.itemStatus === 'CANCELLED') continue;
      const lineGross = Number(line.unitPrice) * Number(line.quantity);
      const lineNet = lineGross * discountFactor;
      const taxRate = Number(line.taxRate ?? 5);
      totalTax += (lineNet * taxRate) / 100;
    }
  }

  const cgstAmount = roundMoney(totalTax / 2);
  const sgstAmount = roundMoney(totalTax - cgstAmount);
  const totalAmount = roundMoney(net + cgstAmount + sgstAmount);

  return {
    subtotal: toMoneyStr(subtotal),
    discountAmount: toMoneyStr(clampedDiscount),
    cgstAmount: toMoneyStr(cgstAmount),
    sgstAmount: toMoneyStr(sgstAmount),
    totalAmount: toMoneyStr(totalAmount),
  };
}

export async function hydrateOrders(db, orderRows) {
  if (orderRows.length === 0) return [];
  const orderIds = orderRows.map((o) => o.orderId);

  const items = await db
    .select({
      orderItemId: orderItems.orderItemId,
      orderId: orderItems.orderId,
      itemId: orderItems.itemId,
      quantity: orderItems.quantity,
      unitPrice: orderItems.unitPrice,
      notes: orderItems.notes,
      itemStatus: orderItems.itemStatus,
      itemCode: menuItems.itemCode,
      itemName: menuItems.itemName,
      category: menuItems.category,
      taxRate: menuItems.taxRate,
    })
    .from(orderItems)
    .innerJoin(menuItems, eq(orderItems.itemId, menuItems.itemId))
    .where(inArray(orderItems.orderId, orderIds))
    .orderBy(asc(orderItems.orderItemId));

  const payRows = await db
    .select()
    .from(payments)
    .where(inArray(payments.orderId, orderIds))
    .orderBy(desc(payments.paymentId));

  const itemsByOrder = new Map();
  for (const it of items) {
    if (!itemsByOrder.has(it.orderId)) itemsByOrder.set(it.orderId, []);
    itemsByOrder.get(it.orderId).push({
      ...it,
      unitPrice: Number(it.unitPrice),
      taxRate: Number(it.taxRate),
    });
  }

  const paymentByOrder = new Map();
  for (const p of payRows) {
    if (!paymentByOrder.has(p.orderId)) {
      paymentByOrder.set(p.orderId, { ...p, amount: Number(p.amount) });
    }
  }

  return orderRows.map((o) => ({
    ...o,
    subtotal: Number(o.subtotal),
    discountAmount: Number(o.discountAmount),
    cgstAmount: Number(o.cgstAmount),
    sgstAmount: Number(o.sgstAmount),
    totalAmount: Number(o.totalAmount),
    items: itemsByOrder.get(o.orderId) || [],
    latestPayment: paymentByOrder.get(o.orderId) || null,
  }));
}

export async function fetchOrderById(db, orderId) {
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
    .where(eq(orders.orderId, orderId))
    .limit(1);

  if (rows.length === 0) return null;
  const [hydrated] = await hydrateOrders(db, rows);
  return hydrated;
}

export function createOrdersRouter(db, auth, io) {
  const router = Router();

  // GET /api/orders
  router.get(
    '/',
    auth.requireAuth,
    asyncHandler(async (req, res) => {
      const { status, orderType } = req.query;
      const conditions = [];

      if (status) {
        const list = String(status)
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter((s) => VALID_ORDER_STATUSES.has(s));
        if (list.length > 0) conditions.push(inArray(orders.status, list));
      }
      if (orderType && VALID_ORDER_TYPES.has(String(orderType).toUpperCase())) {
        conditions.push(eq(orders.orderType, String(orderType).toUpperCase()));
      }

      if (req.user.role === 'CUSTOMER') {
        // Customers can view their own self-orders
        conditions.push(eq(orders.staffId, req.user.userId));
      }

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
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(orders.orderId));

      res.json(await hydrateOrders(db, rows));
    })
  );

  // GET /api/orders/:id
  router.get(
    '/:id',
    auth.requireAuth,
    asyncHandler(async (req, res) => {
      const orderId = parseId(req.params.id, 'order ID');
      const order = await fetchOrderById(db, orderId);
      if (!order) throw new ApiError(404, 'Order not found');
      if (req.user.role === 'CUSTOMER' && order.staffId !== req.user.userId) {
        throw new ApiError(403, 'Cannot view another guest order');
      }
      res.json(order);
    })
  );

  // POST /api/orders — Atomic Order Creation & Price Snapshotting
  router.post(
    '/',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'WAITER', 'CASHIER', 'CUSTOMER'),
    asyncHandler(async (req, res) => {
      const orderType = String(req.body.orderType || req.body.order_type || 'DINE_IN').toUpperCase();
      if (!VALID_ORDER_TYPES.has(orderType)) {
        throw new ApiError(400, 'Invalid orderType (must be DINE_IN or TAKEAWAY)');
      }

      const tableIdRaw = req.body.tableId ?? req.body.table_id;
      const tableId = tableIdRaw ? parseId(tableIdRaw, 'table ID') : null;
      if (orderType === 'DINE_IN' && tableId === null) {
        throw new ApiError(400, 'DINE_IN orders require a dining table');
      }

      const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
      if (rawItems.length === 0) {
        throw new ApiError(400, 'Order must contain at least one menu item');
      }

      const discountAmount = Number(req.body.discountAmount ?? req.body.discount_amount ?? 0);
      if (!Number.isFinite(discountAmount) || discountAmount < 0) {
        throw new ApiError(400, 'Discount cannot be negative');
      }

      const customerName = String(req.body.customerName || req.body.customer_name || req.user.name || 'Walk-in Guest').trim();
      const customerPhone = req.body.customerPhone || req.body.customer_phone
        ? String(req.body.customerPhone || req.body.customer_phone).trim()
        : null;
      const allowOccupiedTable = Boolean(req.body.allowOccupiedTable);

      const lockKey = tableId ? `table:${tableId}` : `takeaway:${req.user.userId}`;

      const result = await withLock(lockKey, async () => {
        return db.transaction(async (tx) => {
          let updatedTable = null;
          if (orderType === 'DINE_IN' && tableId !== null) {
            const lockedTableRes = await tx.execute(
              sql`SELECT * FROM dining_tables WHERE table_id = ${tableId} FOR UPDATE`
            );
            const table = lockedTableRes.rows?.[0];
            if (!table) {
              throw new ApiError(404, 'Dining table not found');
            }
            if (table.status === 'OCCUPIED' && !allowOccupiedTable) {
              throw new ApiError(409, `Table ${table.table_number} is already OCCUPIED`);
            }
            if (table.status === 'CLEANING') {
              throw new ApiError(409, `Table ${table.table_number} is currently CLEANING`);
            }
          }

          // Validate ALL items first; zero partial orders allowed
          const resolvedLines = [];
          for (const raw of rawItems) {
            const itemId = parseId(raw.itemId ?? raw.item_id, 'menu item ID');
            const quantity = Number(raw.quantity);
            if (!Number.isInteger(quantity) || quantity <= 0) {
              throw new ApiError(400, 'Each item quantity must be a positive integer');
            }

            const [menuItem] = await tx
              .select()
              .from(menuItems)
              .where(eq(menuItems.itemId, itemId))
              .limit(1);

            if (!menuItem) {
              throw new ApiError(400, `Menu item #${itemId} does not exist`);
            }
            if (!menuItem.available) {
              throw new ApiError(400, `${menuItem.itemName} is currently unavailable`);
            }

            resolvedLines.push({
              itemId: menuItem.itemId,
              quantity,
              unitPrice: Number(menuItem.price),
              taxRate: Number(menuItem.taxRate),
              notes: raw.notes ? String(raw.notes).trim().slice(0, 255) : null,
              itemStatus: 'QUEUED',
            });
          }

          let customerId = null;
          if (customerPhone) {
            const [existingCustomer] = await tx
              .select()
              .from(customers)
              .where(eq(customers.phone, customerPhone))
              .limit(1);
            if (existingCustomer) {
              customerId = existingCustomer.customerId;
              await tx
                .update(customers)
                .set({ visitsCount: existingCustomer.visitsCount + 1 })
                .where(eq(customers.customerId, customerId));
            } else {
              const [newCust] = await tx
                .insert(customers)
                .values({ name: customerName, phone: customerPhone, visitsCount: 1 })
                .returning();
              customerId = newCust.customerId;
            }
          }

          const totals = computeOrderTotals(resolvedLines, discountAmount);
          const countRes = await tx.execute(sql`SELECT COALESCE(MAX(order_id), 0) + 1001 AS next_seq FROM orders`);
          const nextSeq = Number(countRes.rows?.[0]?.next_seq || Date.now());
          const orderNumber = `ORD-2026-${nextSeq}`;

          const [createdOrder] = await tx
            .insert(orders)
            .values({
              orderNumber,
              customerId,
              tableId,
              staffId: req.user.userId,
              orderType,
              status: 'CONFIRMED',
              ...totals,
            })
            .returning();

          await tx.insert(orderItems).values(
            resolvedLines.map((line) => ({
              orderId: createdOrder.orderId,
              itemId: line.itemId,
              quantity: line.quantity,
              unitPrice: toMoneyStr(line.unitPrice),
              notes: line.notes,
              itemStatus: 'QUEUED',
            }))
          );

          if (orderType === 'DINE_IN' && tableId !== null) {
            [updatedTable] = await tx
              .update(diningTables)
              .set({ status: 'OCCUPIED', updatedAt: new Date() })
              .where(eq(diningTables.tableId, tableId))
              .returning();
          }

          await logAudit(tx, {
            userId: req.user.userId,
            action: 'ORDER_CREATED',
            entity: 'ORDERS',
            details: `Created ${orderNumber} (${orderType}) Total ₹${totals.totalAmount}`,
          });

          return { orderId: createdOrder.orderId, updatedTable };
        });
      });

      const hydrated = await fetchOrderById(db, result.orderId);
      io.emit('KOT_NEW', hydrated);
      io.emit('ORDER_UPDATED', hydrated);
      if (result.updatedTable) {
        io.emit('TABLE_UPDATED', result.updatedTable);
      }
      res.status(201).json(hydrated);
    })
  );

  // PATCH /api/orders/:id — Modify/add/cancel items ONLY before READY/SERVED/PAID
  router.patch(
    '/:id',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'WAITER', 'CASHIER'),
    asyncHandler(async (req, res) => {
      const orderId = parseId(req.params.id, 'order ID');

      const out = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(orders)
          .where(eq(orders.orderId, orderId))
          .limit(1);

        if (!existing) throw new ApiError(404, 'Order not found');
        if (['READY', 'SERVED', 'PAID', 'CANCELLED'].includes(existing.status)) {
          throw new ApiError(409, `Cannot modify order in ${existing.status} state`);
        }

        if (Array.isArray(req.body.addItems) && req.body.addItems.length > 0) {
          for (const raw of req.body.addItems) {
            const itemId = parseId(raw.itemId, 'menu item ID');
            const quantity = Number(raw.quantity);
            if (!Number.isInteger(quantity) || quantity <= 0) {
              throw new ApiError(400, 'Item quantity must be positive');
            }
            const [menuItem] = await tx
              .select()
              .from(menuItems)
              .where(eq(menuItems.itemId, itemId))
              .limit(1);
            if (!menuItem || !menuItem.available) {
              throw new ApiError(400, 'Menu item unavailable');
            }
            await tx.insert(orderItems).values({
              orderId,
              itemId: menuItem.itemId,
              quantity,
              unitPrice: menuItem.price,
              notes: raw.notes ? String(raw.notes).trim() : null,
              itemStatus: 'QUEUED',
            });
          }
        }

        const currentItems = await tx
          .select({
            orderItemId: orderItems.orderItemId,
            quantity: orderItems.quantity,
            unitPrice: orderItems.unitPrice,
            itemStatus: orderItems.itemStatus,
            taxRate: menuItems.taxRate,
          })
          .from(orderItems)
          .innerJoin(menuItems, eq(orderItems.itemId, menuItems.itemId))
          .where(eq(orderItems.orderId, orderId));

        const discountAmount =
          req.body.discountAmount !== undefined
            ? Number(req.body.discountAmount)
            : Number(existing.discountAmount);
        const totals = computeOrderTotals(currentItems, discountAmount);

        await tx.update(orders).set(totals).where(eq(orders.orderId, orderId));
        return orderId;
      });

      const hydrated = await fetchOrderById(db, out);
      io.emit('ORDER_UPDATED', hydrated);
      res.json(hydrated);
    })
  );

  // PATCH /api/orders/:id/status
  router.patch(
    '/:id/status',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'WAITER', 'KITCHEN', 'CASHIER'),
    asyncHandler(async (req, res) => {
      const orderId = parseId(req.params.id, 'order ID');
      const nextStatus = String(req.body.status || '').toUpperCase();
      if (!VALID_ORDER_STATUSES.has(nextStatus)) {
        throw new ApiError(400, 'Invalid order status');
      }

      const result = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(orders)
          .where(eq(orders.orderId, orderId))
          .limit(1);

        if (!existing) throw new ApiError(404, 'Order not found');
        if (existing.status === 'PAID') {
          throw new ApiError(409, 'Paid orders cannot transition status');
        }
        if (nextStatus === 'CANCELLED' && ['READY', 'SERVED'].includes(existing.status)) {
          throw new ApiError(409, `Cannot cancel order once ${existing.status}`);
        }

        await tx.update(orders).set({ status: nextStatus }).where(eq(orders.orderId, orderId));

        if (nextStatus === 'CANCELLED') {
          await tx
            .update(orderItems)
            .set({ itemStatus: 'CANCELLED' })
            .where(eq(orderItems.orderId, orderId));
        } else if (nextStatus === 'SERVED') {
          await tx
            .update(orderItems)
            .set({ itemStatus: 'SERVED' })
            .where(and(eq(orderItems.orderId, orderId), eq(orderItems.itemStatus, 'READY')));
        }

        let freedTable = null;
        if (nextStatus === 'CANCELLED' && existing.tableId) {
          [freedTable] = await tx
            .update(diningTables)
            .set({ status: 'AVAILABLE', updatedAt: new Date() })
            .where(eq(diningTables.tableId, existing.tableId))
            .returning();
        }

        await logAudit(tx, {
          userId: req.user.userId,
          action: 'ORDER_STATUS_CHANGED',
          entity: 'ORDERS',
          details: `${existing.orderNumber}: ${existing.status} -> ${nextStatus}`,
        });

        return { orderId, freedTable };
      });

      const hydrated = await fetchOrderById(db, result.orderId);
      io.emit('ORDER_UPDATED', hydrated);
      if (nextStatus === 'READY') io.emit('ORDER_READY', hydrated);
      if (result.freedTable) io.emit('TABLE_UPDATED', result.freedTable);
      res.json(hydrated);
    })
  );

  // PATCH /api/orders/:id/items/:itemId/status
  router.patch(
    '/:id/items/:itemId/status',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'KITCHEN', 'WAITER'),
    asyncHandler(async (req, res) => {
      const orderId = parseId(req.params.id, 'order ID');
      const orderItemId = parseId(req.params.itemId, 'order item ID');
      const nextStatus = String(req.body.itemStatus || req.body.status || '').toUpperCase();

      await db.transaction(async (tx) => {
        const [item] = await tx
          .select()
          .from(orderItems)
          .where(and(eq(orderItems.orderId, orderId), eq(orderItems.orderItemId, orderItemId)))
          .limit(1);

        if (!item) throw new ApiError(404, 'Order item not found');
        if (!ITEM_TRANSITIONS[item.itemStatus]?.has(nextStatus)) {
          throw new ApiError(409, `Invalid item transition from ${item.itemStatus} to ${nextStatus}`);
        }

        await tx
          .update(orderItems)
          .set({ itemStatus: nextStatus })
          .where(eq(orderItems.orderItemId, orderItemId));

        const allItems = await tx
          .select({
            orderItemId: orderItems.orderItemId,
            quantity: orderItems.quantity,
            unitPrice: orderItems.unitPrice,
            itemStatus: orderItems.itemStatus,
            taxRate: menuItems.taxRate,
          })
          .from(orderItems)
          .innerJoin(menuItems, eq(orderItems.itemId, menuItems.itemId))
          .where(eq(orderItems.orderId, orderId));

        const activeItems = allItems.filter((i) => i.itemStatus !== 'CANCELLED');
        const [parentOrder] = await tx.select().from(orders).where(eq(orders.orderId, orderId)).limit(1);

        let nextOrderStatus = parentOrder.status;
        if (activeItems.length === 0) {
          nextOrderStatus = 'CANCELLED';
        } else if (activeItems.every((i) => i.itemStatus === 'SERVED')) {
          nextOrderStatus = 'SERVED';
        } else if (activeItems.every((i) => i.itemStatus === 'READY' || i.itemStatus === 'SERVED')) {
          nextOrderStatus = 'READY';
        } else if (activeItems.some((i) => i.itemStatus === 'COOKING' || i.itemStatus === 'READY')) {
          nextOrderStatus = 'PREPARING';
        }

        const totals = computeOrderTotals(allItems, Number(parentOrder.discountAmount));
        await tx
          .update(orders)
          .set({ status: nextOrderStatus, ...totals })
          .where(eq(orders.orderId, orderId));
      });

      const hydrated = await fetchOrderById(db, orderId);
      io.emit('ORDER_UPDATED', hydrated);
      if (hydrated.status === 'READY') io.emit('ORDER_READY', hydrated);
      res.json(hydrated);
    })
  );

  return router;
}
