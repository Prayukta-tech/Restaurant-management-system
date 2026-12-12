import { and, asc, eq, ilike, or } from 'drizzle-orm';
import { Router } from 'express';
import { inventoryStock, menuItems } from '../db/schema.js';
import { logAudit } from '../utils/audit.js';
import { ApiError, asyncHandler, parseId, toMoneyStr } from '../utils/http.js';

function serializeMenuItem(row) {
  return {
    itemId: row.itemId,
    itemCode: row.itemCode,
    itemName: row.itemName,
    category: row.category,
    description: row.description,
    price: Number(row.price),
    taxRate: Number(row.taxRate),
    available: row.available,
    inventoryId: row.inventoryId,
    stockUsagePerOrder: Number(row.stockUsagePerOrder),
    inventoryName: row.inventoryName || null,
    stockQuantity: row.stockQuantity !== null && row.stockQuantity !== undefined ? Number(row.stockQuantity) : null,
  };
}

export function createMenuRouter(db, auth) {
  const router = Router();

  // GET /api/menu?search=&category=&available=
  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const { search, category, available } = req.query;
      const conditions = [];

      if (category && category !== 'ALL') {
        conditions.push(eq(menuItems.category, String(category)));
      }
      if (available === 'true') {
        conditions.push(eq(menuItems.available, true));
      } else if (available === 'false') {
        conditions.push(eq(menuItems.available, false));
      }
      if (search && String(search).trim()) {
        const term = `%${String(search).trim()}%`;
        conditions.push(
          or(
            ilike(menuItems.itemName, term),
            ilike(menuItems.itemCode, term),
            ilike(menuItems.description, term)
          )
        );
      }

      const rows = await db
        .select({
          itemId: menuItems.itemId,
          itemCode: menuItems.itemCode,
          itemName: menuItems.itemName,
          category: menuItems.category,
          description: menuItems.description,
          price: menuItems.price,
          taxRate: menuItems.taxRate,
          available: menuItems.available,
          inventoryId: menuItems.inventoryId,
          stockUsagePerOrder: menuItems.stockUsagePerOrder,
          inventoryName: inventoryStock.itemName,
          stockQuantity: inventoryStock.stockQuantity,
        })
        .from(menuItems)
        .leftJoin(inventoryStock, eq(menuItems.inventoryId, inventoryStock.inventoryId))
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(asc(menuItems.category), asc(menuItems.itemCode));

      res.json(rows.map(serializeMenuItem));
    })
  );

  // POST /api/menu (ADMIN, MANAGER)
  router.post(
    '/',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const itemCode = String(req.body.itemCode || req.body.item_code || '').trim().toUpperCase();
      const itemName = String(req.body.itemName || req.body.item_name || '').trim();
      const category = String(req.body.category || '').trim();
      const description = req.body.description ? String(req.body.description).trim() : null;
      const price = Number(req.body.price);
      const taxRate = Number(req.body.taxRate ?? req.body.tax_rate ?? 5);
      const available = req.body.available !== undefined ? Boolean(req.body.available) : true;
      const inventoryId = req.body.inventoryId ? parseId(req.body.inventoryId, 'inventory ID') : null;
      const stockUsagePerOrder = Number(req.body.stockUsagePerOrder ?? 1);

      if (!itemCode || !itemName || !category) {
        throw new ApiError(400, 'Item code, name, and category are required');
      }
      if (!Number.isFinite(price) || price < 0) {
        throw new ApiError(400, 'Price must be non-negative');
      }
      if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 28) {
        throw new ApiError(400, 'Tax rate must be between 0 and 28');
      }

      const dup = await db
        .select({ itemId: menuItems.itemId })
        .from(menuItems)
        .where(eq(menuItems.itemCode, itemCode))
        .limit(1);
      if (dup.length > 0) {
        throw new ApiError(409, `Item code ${itemCode} already exists`);
      }

      const [created] = await db
        .insert(menuItems)
        .values({
          itemCode,
          itemName,
          category,
          description,
          price: toMoneyStr(price),
          taxRate: toMoneyStr(taxRate),
          available,
          inventoryId,
          stockUsagePerOrder: toMoneyStr(stockUsagePerOrder),
        })
        .returning();

      await logAudit(db, {
        userId: req.user.userId,
        action: 'MENU_ITEM_CREATED',
        entity: 'MENU_ITEMS',
        details: `Added ${itemCode} ${itemName} at ₹${toMoneyStr(price)}`,
      });

      res.status(201).json(serializeMenuItem(created));
    })
  );

  // PATCH /api/menu/:id (ADMIN, MANAGER)
  router.patch(
    '/:id',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const itemId = parseId(req.params.id, 'menu item ID');
      const [existing] = await db
        .select()
        .from(menuItems)
        .where(eq(menuItems.itemId, itemId))
        .limit(1);

      if (!existing) {
        throw new ApiError(404, 'Menu item not found');
      }

      const updates = {};
      if (req.body.itemName !== undefined) updates.itemName = String(req.body.itemName).trim();
      if (req.body.category !== undefined) updates.category = String(req.body.category).trim();
      if (req.body.description !== undefined) updates.description = String(req.body.description).trim();
      if (req.body.available !== undefined) updates.available = Boolean(req.body.available);
      if (req.body.price !== undefined) {
        const price = Number(req.body.price);
        if (!Number.isFinite(price) || price < 0) throw new ApiError(400, 'Invalid price');
        updates.price = toMoneyStr(price);
      }
      if (req.body.taxRate !== undefined) {
        const taxRate = Number(req.body.taxRate);
        if (!Number.isFinite(taxRate) || taxRate < 0) throw new ApiError(400, 'Invalid tax rate');
        updates.taxRate = toMoneyStr(taxRate);
      }
      if (req.body.inventoryId !== undefined) {
        updates.inventoryId = req.body.inventoryId ? parseId(req.body.inventoryId, 'inventory ID') : null;
      }
      if (req.body.stockUsagePerOrder !== undefined) {
        const usage = Number(req.body.stockUsagePerOrder);
        if (!Number.isFinite(usage) || usage < 0) throw new ApiError(400, 'Invalid stock usage');
        updates.stockUsagePerOrder = toMoneyStr(usage);
      }

      const [updated] = await db
        .update(menuItems)
        .set(updates)
        .where(eq(menuItems.itemId, itemId))
        .returning();

      await logAudit(db, {
        userId: req.user.userId,
        action: 'MENU_ITEM_UPDATED',
        entity: 'MENU_ITEMS',
        details: `Updated ${updated.itemCode} (${updated.itemName})`,
      });

      res.json(serializeMenuItem(updated));
    })
  );

  // DELETE /api/menu/:id (ADMIN, MANAGER)
  router.delete(
    '/:id',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const itemId = parseId(req.params.id, 'menu item ID');
      const [existing] = await db
        .select()
        .from(menuItems)
        .where(eq(menuItems.itemId, itemId))
        .limit(1);
      if (!existing) {
        throw new ApiError(404, 'Menu item not found');
      }

      try {
        await db.delete(menuItems).where(eq(menuItems.itemId, itemId));
      } catch {
        // Item has historical order references; archive by marking unavailable instead
        await db
          .update(menuItems)
          .set({ available: false })
          .where(eq(menuItems.itemId, itemId));
        return res.json({ archived: true, message: 'Item referenced by past orders; marked unavailable.' });
      }

      await logAudit(db, {
        userId: req.user.userId,
        action: 'MENU_ITEM_DELETED',
        entity: 'MENU_ITEMS',
        details: `Deleted menu item ${existing.itemCode}`,
      });

      res.status(204).end();
    })
  );

  return router;
}
