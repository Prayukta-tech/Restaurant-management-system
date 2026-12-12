import bcrypt from 'bcryptjs';
import { asc, eq } from 'drizzle-orm';
import { Router } from 'express';
import { customers, usersMaster } from '../db/schema.js';
import { sanitizeUser, signToken } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';
import { ApiError, asyncHandler, parseId } from '../utils/http.js';

const STAFF_ROLES = new Set(['ADMIN', 'MANAGER', 'WAITER', 'CASHIER', 'KITCHEN', 'CUSTOMER']);

export function createAuthRouter(db, auth) {
  const router = Router();

  // POST /api/auth/register — registers a CUSTOMER account (or ADMIN can create staff via POST /api/users)
  router.post(
    '/auth/register',
    asyncHandler(async (req, res) => {
      const name = String(req.body.name || '').trim();
      const username = String(req.body.username || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const phone = String(req.body.phone || '').trim();
      const email = req.body.email ? String(req.body.email).trim() : null;

      if (!name || !username || password.length < 6) {
        throw new ApiError(400, 'Name, username, and password (min 6 chars) are required');
      }

      const existing = await db
        .select({ userId: usersMaster.userId })
        .from(usersMaster)
        .where(eq(usersMaster.username, username))
        .limit(1);

      if (existing.length > 0) {
        throw new ApiError(409, 'Username is already taken');
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const created = await db.transaction(async (tx) => {
        const [user] = await tx
          .insert(usersMaster)
          .values({
            name,
            username,
            passwordHash,
            role: 'CUSTOMER',
            active: true,
          })
          .returning();

        if (phone) {
          const existingCust = await tx
            .select()
            .from(customers)
            .where(eq(customers.phone, phone))
            .limit(1);
          if (existingCust.length === 0) {
            await tx.insert(customers).values({ name, phone, email, visitsCount: 1 });
          }
        }

        await logAudit(tx, {
          userId: user.userId,
          action: 'USER_REGISTERED',
          entity: 'USERS',
          details: `Customer account registered: ${username}`,
        });

        return user;
      });

      const safeUser = sanitizeUser(created);
      const token = signToken(safeUser);
      res.status(201).json({ token, user: safeUser });
    })
  );

  // POST /api/auth/login
  router.post(
    '/auth/login',
    asyncHandler(async (req, res) => {
      const username = String(req.body.username || '').trim().toLowerCase();
      const password = String(req.body.password || '');

      if (!username || !password) {
        throw new ApiError(400, 'Username and password are required');
      }

      const [user] = await db
        .select()
        .from(usersMaster)
        .where(eq(usersMaster.username, username))
        .limit(1);

      if (!user) {
        throw new ApiError(401, 'Invalid username or password');
      }
      if (!user.active) {
        throw new ApiError(403, 'Account is deactivated. Contact Admin.');
      }

      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) {
        throw new ApiError(401, 'Invalid username or password');
      }

      await logAudit(db, {
        userId: user.userId,
        action: 'USER_LOGIN',
        entity: 'AUTH',
        details: `${user.username} (${user.role}) signed in`,
      });

      const safeUser = sanitizeUser(user);
      const token = signToken(safeUser);
      res.json({ token, user: safeUser });
    })
  );

  // GET /api/users/me
  router.get('/users/me', auth.requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  // GET /api/users (ADMIN, MANAGER)
  router.get(
    '/users',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const rows = await db
        .select({
          userId: usersMaster.userId,
          name: usersMaster.name,
          username: usersMaster.username,
          role: usersMaster.role,
          active: usersMaster.active,
          createdAt: usersMaster.createdAt,
        })
        .from(usersMaster)
        .orderBy(asc(usersMaster.userId));
      res.json(rows);
    })
  );

  // POST /api/users (ADMIN only)
  router.post(
    '/users',
    auth.requireAuth,
    auth.requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      const name = String(req.body.name || '').trim();
      const username = String(req.body.username || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const role = String(req.body.role || 'WAITER').toUpperCase();

      if (!name || !username || password.length < 6) {
        throw new ApiError(400, 'Name, username, and password (min 6 chars) are required');
      }
      if (!STAFF_ROLES.has(role)) {
        throw new ApiError(400, 'Invalid role');
      }

      const existing = await db
        .select({ userId: usersMaster.userId })
        .from(usersMaster)
        .where(eq(usersMaster.username, username))
        .limit(1);
      if (existing.length > 0) {
        throw new ApiError(409, 'Username already exists');
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const [created] = await db
        .insert(usersMaster)
        .values({ name, username, passwordHash, role, active: true })
        .returning();

      await logAudit(db, {
        userId: req.user.userId,
        action: 'STAFF_CREATED',
        entity: 'USERS',
        details: `Created user ${username} with role ${role}`,
      });

      res.status(201).json(sanitizeUser(created));
    })
  );

  // PATCH /api/users/:id (ADMIN only)
  router.patch(
    '/users/:id',
    auth.requireAuth,
    auth.requireRole('ADMIN'),
    asyncHandler(async (req, res) => {
      const userId = parseId(req.params.id, 'user ID');
      const [existing] = await db
        .select()
        .from(usersMaster)
        .where(eq(usersMaster.userId, userId))
        .limit(1);

      if (!existing) {
        throw new ApiError(404, 'User not found');
      }

      const updates = {};
      if (req.body.name !== undefined) {
        const name = String(req.body.name).trim();
        if (!name) throw new ApiError(400, 'Name cannot be empty');
        updates.name = name;
      }
      if (req.body.role !== undefined) {
        const role = String(req.body.role).toUpperCase();
        if (!STAFF_ROLES.has(role)) throw new ApiError(400, 'Invalid role');
        updates.role = role;
      }
      if (req.body.active !== undefined) {
        updates.active = Boolean(req.body.active);
      }

      const [updated] = await db
        .update(usersMaster)
        .set(updates)
        .where(eq(usersMaster.userId, userId))
        .returning();

      await logAudit(db, {
        userId: req.user.userId,
        action: 'USER_UPDATED',
        entity: 'USERS',
        details: `Updated user ${updated.username}: ${JSON.stringify(updates)}`,
      });

      res.json(sanitizeUser(updated));
    })
  );

  return router;
}
