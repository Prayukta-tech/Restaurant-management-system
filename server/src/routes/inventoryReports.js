import { and, asc, desc, eq, gte, lte, ne } from 'drizzle-orm';
import { Router } from 'express';
import {
  customers,
  inventoryStock,
  menuItems,
  orderItems,
  orders,
  payments,
} from '../db/schema.js';
import { logAudit } from '../utils/audit.js';
import { ApiError, asyncHandler, parseId, roundMoney, toMoneyStr } from '../utils/http.js';

function serializeInventory(row) {
  const qty = Number(row.stockQuantity);
  const reorder = Number(row.reorderLevel);
  return {
    inventoryId: row.inventoryId,
    itemName: row.itemName,
    stockQuantity: qty,
    reorderLevel: reorder,
    unit: row.unit,
    isLowStock: qty <= reorder,
    updatedAt: row.updatedAt,
  };
}

function buildDateFilters(from, to, column) {
  const conds = [];
  if (from) {
    const start = new Date(`${from}T00:00:00`);
    if (!Number.isNaN(start.getTime())) conds.push(gte(column, start));
  }
  if (to) {
    const end = new Date(`${to}T23:59:59.999`);
    if (!Number.isNaN(end.getTime())) conds.push(lte(column, end));
  }
  return conds;
}

export function createInventoryReportsRouter(db, auth, io) {
  const router = Router();

  // GET /api/inventory
  router.get(
    '/inventory',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'KITCHEN'),
    asyncHandler(async (req, res) => {
      const rows = await db
        .select()
        .from(inventoryStock)
        .orderBy(asc(inventoryStock.itemName));

      const serialized = rows.map(serializeInventory);
      if (req.query.lowStockOnly === 'true') {
        return res.json(serialized.filter((i) => i.isLowStock));
      }
      res.json(serialized);
    })
  );

  // POST /api/inventory (ADMIN, MANAGER)
  router.post(
    '/inventory',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const itemName = String(req.body.itemName || req.body.item_name || '').trim();
      const unit = String(req.body.unit || 'kg').trim();
      const stockQuantity = Number(req.body.stockQuantity ?? req.body.stock_quantity ?? 0);
      const reorderLevel = Number(req.body.reorderLevel ?? req.body.reorder_level ?? 5);

      if (!itemName || !unit) throw new ApiError(400, 'Ingredient name and unit are required');
      if (!Number.isFinite(stockQuantity) || stockQuantity < 0 || !Number.isFinite(reorderLevel) || reorderLevel < 0) {
        throw new ApiError(400, 'Stock quantity and reorder level must be non-negative');
      }

      const [created] = await db
        .insert(inventoryStock)
        .values({
          itemName,
          unit,
          stockQuantity: toMoneyStr(stockQuantity),
          reorderLevel: toMoneyStr(reorderLevel),
        })
        .returning();

      await logAudit(db, {
        userId: req.user.userId,
        action: 'INVENTORY_CREATED',
        entity: 'INVENTORY_STOCK',
        details: `Added ${itemName} (${stockQuantity} ${unit})`,
      });

      const out = serializeInventory(created);
      if (out.isLowStock) io.emit('LOW_STOCK_ALERT', [out]);
      res.status(201).json(out);
    })
  );

  // PATCH /api/inventory/:id (ADMIN, MANAGER, KITCHEN)
  router.patch(
    '/inventory/:id',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'KITCHEN'),
    asyncHandler(async (req, res) => {
      const inventoryId = parseId(req.params.id, 'inventory ID');
      const [existing] = await db
        .select()
        .from(inventoryStock)
        .where(eq(inventoryStock.inventoryId, inventoryId))
        .limit(1);

      if (!existing) throw new ApiError(404, 'Inventory item not found');

      let nextQty = Number(existing.stockQuantity);
      if (req.body.delta !== undefined) {
        const delta = Number(req.body.delta);
        if (!Number.isFinite(delta)) throw new ApiError(400, 'Invalid stock delta');
        nextQty = Math.max(0, roundMoney(nextQty + delta));
      } else if (req.body.stockQuantity !== undefined) {
        const qty = Number(req.body.stockQuantity);
        if (!Number.isFinite(qty) || qty < 0) throw new ApiError(400, 'Stock cannot be negative');
        nextQty = roundMoney(qty);
      }

      const nextReorder =
        req.body.reorderLevel !== undefined
          ? Math.max(0, roundMoney(Number(req.body.reorderLevel)))
          : Number(existing.reorderLevel);

      const [updated] = await db
        .update(inventoryStock)
        .set({
          stockQuantity: toMoneyStr(nextQty),
          reorderLevel: toMoneyStr(nextReorder),
          updatedAt: new Date(),
        })
        .where(eq(inventoryStock.inventoryId, inventoryId))
        .returning();

      await logAudit(db, {
        userId: req.user.userId,
        action: 'INVENTORY_UPDATED',
        entity: 'INVENTORY_STOCK',
        details: `${updated.itemName} stock -> ${updated.stockQuantity} ${updated.unit}`,
      });

      const out = serializeInventory(updated);
      if (out.isLowStock) io.emit('LOW_STOCK_ALERT', [out]);
      res.json(out);
    })
  );

  // GET /api/reports/sales?from=YYYY-MM-DD&to=YYYY-MM-DD
  router.get(
    '/reports/sales',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'CASHIER'),
    asyncHandler(async (req, res) => {
      const { from, to } = req.query;
      const orderConds = [eq(orders.status, 'PAID'), ...buildDateFilters(from, to, orders.orderDatetime)];
      const paidOrders = await db
        .select()
        .from(orders)
        .where(and(...orderConds))
        .orderBy(desc(orders.orderDatetime));

      const paymentConds = [eq(payments.status, 'SUCCESS'), ...buildDateFilters(from, to, payments.paidAt)];
      const successPayments = await db
        .select()
        .from(payments)
        .where(and(...paymentConds));

      let grossSales = 0;
      let totalDiscounts = 0;
      let cgstCollected = 0;
      let sgstCollected = 0;
      let netRevenue = 0;

      for (const ord of paidOrders) {
        grossSales += Number(ord.subtotal);
        totalDiscounts += Number(ord.discountAmount);
        cgstCollected += Number(ord.cgstAmount);
        sgstCollected += Number(ord.sgstAmount);
        netRevenue += Number(ord.totalAmount);
      }

      const modeTotals = { UPI: 0, CARD: 0, CASH: 0 };
      for (const p of successPayments) {
        modeTotals[p.mode] = roundMoney((modeTotals[p.mode] || 0) + Number(p.amount));
      }
      const totalPaid = Object.values(modeTotals).reduce((a, b) => a + b, 0);
      const paymentBreakdown = Object.entries(modeTotals).map(([mode, amount]) => ({
        mode,
        amount: roundMoney(amount),
        percentage: totalPaid > 0 ? roundMoney((amount / totalPaid) * 100) : 0,
      }));

      res.json({
        summary: {
          totalOrdersServed: paidOrders.length,
          grossSales: roundMoney(grossSales),
          totalDiscounts: roundMoney(totalDiscounts),
          cgstCollected: roundMoney(cgstCollected),
          sgstCollected: roundMoney(sgstCollected),
          totalGst: roundMoney(cgstCollected + sgstCollected),
          netRevenue: roundMoney(netRevenue),
        },
        paymentBreakdown,
        recentSettledOrders: paidOrders.slice(0, 20).map((o) => ({
          orderId: o.orderId,
          orderNumber: o.orderNumber,
          orderType: o.orderType,
          orderDatetime: o.orderDatetime,
          subtotal: Number(o.subtotal),
          discountAmount: Number(o.discountAmount),
          cgstAmount: Number(o.cgstAmount),
          sgstAmount: Number(o.sgstAmount),
          totalAmount: Number(o.totalAmount),
        })),
      });
    })
  );

  // GET /api/reports/popular-items
  router.get(
    '/reports/popular-items',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const { from, to } = req.query;
      const conds = [
        ne(orders.status, 'CANCELLED'),
        ne(orderItems.itemStatus, 'CANCELLED'),
        ...buildDateFilters(from, to, orders.orderDatetime),
      ];

      const rows = await db
        .select({
          itemId: menuItems.itemId,
          itemCode: menuItems.itemCode,
          itemName: menuItems.itemName,
          category: menuItems.category,
          quantity: orderItems.quantity,
          unitPrice: orderItems.unitPrice,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.orderId))
        .innerJoin(menuItems, eq(orderItems.itemId, menuItems.itemId))
        .where(and(...conds));

      const agg = new Map();
      for (const row of rows) {
        const current = agg.get(row.itemId) || {
          itemId: row.itemId,
          itemCode: row.itemCode,
          itemName: row.itemName,
          category: row.category,
          quantitySold: 0,
          revenue: 0,
        };
        current.quantitySold += Number(row.quantity);
        current.revenue = roundMoney(current.revenue + Number(row.quantity) * Number(row.unitPrice));
        agg.set(row.itemId, current);
      }

      const ranked = [...agg.values()].sort(
        (a, b) => b.quantitySold - a.quantitySold || b.revenue - a.revenue
      );
      res.json(ranked);
    })
  );

  // GET /api/reports/customers
  router.get(
    '/reports/customers',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const custRows = await db.select().from(customers).orderBy(desc(customers.visitsCount));
      const paidOrders = await db
        .select()
        .from(orders)
        .where(eq(orders.status, 'PAID'));

      const statsByCustomer = new Map();
      for (const ord of paidOrders) {
        if (!ord.customerId) continue;
        const cur = statsByCustomer.get(ord.customerId) || { orderCount: 0, totalSpend: 0 };
        cur.orderCount += 1;
        cur.totalSpend = roundMoney(cur.totalSpend + Number(ord.totalAmount));
        statsByCustomer.set(ord.customerId, cur);
      }

      res.json(
        custRows.map((c) => {
          const st = statsByCustomer.get(c.customerId) || { orderCount: 0, totalSpend: 0 };
          return {
            ...c,
            paidOrderCount: st.orderCount,
            totalSpend: st.totalSpend,
          };
        })
      );
    })
  );

  return router;
}
