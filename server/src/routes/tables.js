import { and, asc, desc, eq, ne, sql } from 'drizzle-orm';
import { Router } from 'express';
import { customers, diningTables, orders, reservations } from '../db/schema.js';
import { logAudit } from '../utils/audit.js';
import { ApiError, asyncHandler, parseId } from '../utils/http.js';
import { withLock } from '../utils/locks.js';

const VALID_TABLE_STATUSES = new Set(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING']);
const VALID_RES_STATUSES = new Set(['CONFIRMED', 'SEATED', 'CANCELLED', 'COMPLETED']);

export function createTablesRouter(db, auth, io) {
  const router = Router();

  // GET /api/tables
  router.get(
    '/tables',
    asyncHandler(async (req, res) => {
      const tables = await db.select().from(diningTables).orderBy(asc(diningTables.tableNumber));
      const openOrders = await db
        .select({
          orderId: orders.orderId,
          orderNumber: orders.orderNumber,
          tableId: orders.tableId,
          status: orders.status,
          totalAmount: orders.totalAmount,
        })
        .from(orders)
        .where(and(ne(orders.status, 'PAID'), ne(orders.status, 'CANCELLED')))
        .orderBy(desc(orders.orderId));

      const orderByTable = new Map();
      for (const ord of openOrders) {
        if (ord.tableId && !orderByTable.has(ord.tableId)) {
          orderByTable.set(ord.tableId, {
            orderId: ord.orderId,
            orderNumber: ord.orderNumber,
            status: ord.status,
            totalAmount: Number(ord.totalAmount),
          });
        }
      }

      res.json(
        tables.map((t) => ({
          ...t,
          activeOrder: orderByTable.get(t.tableId) || null,
        }))
      );
    })
  );

  // POST /api/tables (ADMIN, MANAGER)
  router.post(
    '/tables',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const tableNumber = String(req.body.tableNumber || req.body.table_number || '')
        .trim()
        .toUpperCase();
      const capacity = Number(req.body.capacity);
      const section = String(req.body.section || 'Main Hall').trim() || 'Main Hall';

      if (!tableNumber) throw new ApiError(400, 'Table number is required');
      if (!Number.isInteger(capacity) || capacity <= 0) {
        throw new ApiError(400, 'Capacity must be a positive integer');
      }

      const existing = await db
        .select()
        .from(diningTables)
        .where(eq(diningTables.tableNumber, tableNumber))
        .limit(1);
      if (existing.length > 0) {
        throw new ApiError(409, `Table ${tableNumber} already exists`);
      }

      const [created] = await db
        .insert(diningTables)
        .values({ tableNumber, capacity, section, status: 'AVAILABLE' })
        .returning();

      await logAudit(db, {
        userId: req.user.userId,
        action: 'TABLE_CREATED',
        entity: 'DINING_TABLES',
        details: `Created table ${tableNumber} (${capacity} seats, ${section})`,
      });

      io.emit('TABLE_UPDATED', created);
      res.status(201).json({ ...created, activeOrder: null });
    })
  );

  // PATCH /api/tables/:id/status (Atomic allocation & status update)
  router.patch(
    '/tables/:id/status',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'WAITER', 'CASHIER'),
    asyncHandler(async (req, res) => {
      const tableId = parseId(req.params.id, 'table ID');
      const nextStatus = String(req.body.status || '').toUpperCase();
      const requireAvailable = Boolean(req.body.requireAvailable ?? req.body.allocate);

      if (!VALID_TABLE_STATUSES.has(nextStatus)) {
        throw new ApiError(400, 'Invalid table status');
      }

      const updated = await withLock(`table:${tableId}`, async () => {
        return db.transaction(async (tx) => {
          const lockedResult = await tx.execute(
            sql`SELECT * FROM dining_tables WHERE table_id = ${tableId} FOR UPDATE`
          );
          const current = lockedResult.rows?.[0];
          if (!current) {
            throw new ApiError(404, 'Dining table not found');
          }

          if (
            (requireAvailable || (nextStatus === 'OCCUPIED' && current.status === 'OCCUPIED')) &&
            current.status !== 'AVAILABLE'
          ) {
            throw new ApiError(
              409,
              `Table ${current.table_number} is currently ${current.status} and cannot be double-booked`
            );
          }

          const [saved] = await tx
            .update(diningTables)
            .set({ status: nextStatus, updatedAt: new Date() })
            .where(eq(diningTables.tableId, tableId))
            .returning();

          await logAudit(tx, {
            userId: req.user.userId,
            action: 'TABLE_STATUS_CHANGED',
            entity: 'DINING_TABLES',
            details: `Table ${saved.tableNumber}: ${current.status} -> ${nextStatus}`,
          });

          return saved;
        });
      });

      io.emit('TABLE_UPDATED', updated);
      res.json(updated);
    })
  );

  // GET /api/reservations
  router.get(
    '/reservations',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'WAITER', 'CASHIER', 'CUSTOMER'),
    asyncHandler(async (req, res) => {
      const rows = await db
        .select({
          reservationId: reservations.reservationId,
          customerId: reservations.customerId,
          tableId: reservations.tableId,
          reservationTime: reservations.reservationTime,
          partySize: reservations.partySize,
          status: reservations.status,
          notes: reservations.notes,
          customerName: customers.name,
          customerPhone: customers.phone,
          tableNumber: diningTables.tableNumber,
          section: diningTables.section,
          capacity: diningTables.capacity,
        })
        .from(reservations)
        .innerJoin(customers, eq(reservations.customerId, customers.customerId))
        .innerJoin(diningTables, eq(reservations.tableId, diningTables.tableId))
        .orderBy(asc(reservations.reservationTime));

      res.json(rows);
    })
  );

  // POST /api/reservations
  router.post(
    '/reservations',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'WAITER', 'CUSTOMER'),
    asyncHandler(async (req, res) => {
      const customerName = String(req.body.customerName || req.body.customer_name || req.user.name || '').trim();
      const customerPhone = String(req.body.customerPhone || req.body.customer_phone || '').trim();
      const partySize = Number(req.body.partySize || req.body.party_size);
      const tableId = parseId(req.body.tableId || req.body.table_id, 'table ID');
      const rawTime = req.body.reservationTime || req.body.reservation_time;
      const notes = req.body.notes ? String(req.body.notes).trim() : null;

      if (!customerName || !customerPhone) {
        throw new ApiError(400, 'Customer name and phone number are required');
      }
      if (!Number.isInteger(partySize) || partySize <= 0) {
        throw new ApiError(400, 'Party size must be a positive integer');
      }
      const parsedDate = new Date(rawTime);
      if (!rawTime || Number.isNaN(parsedDate.getTime())) {
        throw new ApiError(400, 'Valid reservation date/time is required');
      }

      const result = await withLock(`table:${tableId}`, async () => {
        return db.transaction(async (tx) => {
          const tableLock = await tx.execute(
            sql`SELECT * FROM dining_tables WHERE table_id = ${tableId} FOR UPDATE`
          );
          const table = tableLock.rows?.[0];
          if (!table) {
            throw new ApiError(404, 'Dining table not found');
          }
          if (partySize > table.capacity) {
            throw new ApiError(
              400,
              `Party size (${partySize}) exceeds table ${table.table_number} capacity (${table.capacity})`
            );
          }
          if (table.status !== 'AVAILABLE') {
            throw new ApiError(409, `Table ${table.table_number} is currently ${table.status}`);
          }

          let [customer] = await tx
            .select()
            .from(customers)
            .where(eq(customers.phone, customerPhone))
            .limit(1);

          if (!customer) {
            [customer] = await tx
              .insert(customers)
              .values({ name: customerName, phone: customerPhone, visitsCount: 1 })
              .returning();
          }

          const [createdRes] = await tx
            .insert(reservations)
            .values({
              customerId: customer.customerId,
              tableId,
              reservationTime: parsedDate,
              partySize,
              status: 'CONFIRMED',
              notes,
            })
            .returning();

          const [updatedTable] = await tx
            .update(diningTables)
            .set({ status: 'RESERVED', updatedAt: new Date() })
            .where(eq(diningTables.tableId, tableId))
            .returning();

          await logAudit(tx, {
            userId: req.user.userId,
            action: 'RESERVATION_CREATED',
            entity: 'RESERVATIONS',
            details: `Reserved ${updatedTable.tableNumber} for ${customerName} (${partySize} guests)`,
          });

          return {
            reservation: {
              ...createdRes,
              customerName: customer.name,
              customerPhone: customer.phone,
              tableNumber: updatedTable.tableNumber,
              section: updatedTable.section,
              capacity: updatedTable.capacity,
            },
            updatedTable,
          };
        });
      });

      io.emit('TABLE_UPDATED', result.updatedTable);
      io.emit('RESERVATION_UPDATED', result.reservation);
      res.status(201).json(result.reservation);
    })
  );

  // PATCH /api/reservations/:id
  router.patch(
    '/reservations/:id',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER', 'WAITER', 'CUSTOMER'),
    asyncHandler(async (req, res) => {
      const reservationId = parseId(req.params.id, 'reservation ID');
      const nextStatus = String(req.body.status || '').toUpperCase();
      if (!VALID_RES_STATUSES.has(nextStatus)) {
        throw new ApiError(400, 'Invalid reservation status');
      }
      if (req.user.role === 'CUSTOMER' && nextStatus !== 'CANCELLED') {
        throw new ApiError(403, 'Guests can only cancel their reservations');
      }

      const out = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(reservations)
          .where(eq(reservations.reservationId, reservationId))
          .limit(1);

        if (!existing) {
          throw new ApiError(404, 'Reservation not found');
        }

        const [updatedRes] = await tx
          .update(reservations)
          .set({ status: nextStatus })
          .where(eq(reservations.reservationId, reservationId))
          .returning();

        let updatedTable = null;
        if (nextStatus === 'SEATED') {
          [updatedTable] = await tx
            .update(diningTables)
            .set({ status: 'OCCUPIED', updatedAt: new Date() })
            .where(eq(diningTables.tableId, existing.tableId))
            .returning();
        } else if (nextStatus === 'CANCELLED' || nextStatus === 'COMPLETED') {
          [updatedTable] = await tx
            .update(diningTables)
            .set({ status: 'AVAILABLE', updatedAt: new Date() })
            .where(
              and(eq(diningTables.tableId, existing.tableId), eq(diningTables.status, 'RESERVED'))
            )
            .returning();
        }

        await logAudit(tx, {
          userId: req.user.userId,
          action: 'RESERVATION_UPDATED',
          entity: 'RESERVATIONS',
          details: `Reservation #${reservationId} status -> ${nextStatus}`,
        });

        return { updatedRes, updatedTable };
      });

      if (out.updatedTable) {
        io.emit('TABLE_UPDATED', out.updatedTable);
      }
      io.emit('RESERVATION_UPDATED', out.updatedRes);
      res.json(out.updatedRes);
    })
  );

  return router;
}
