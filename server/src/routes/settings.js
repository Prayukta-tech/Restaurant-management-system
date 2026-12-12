import { eq } from 'drizzle-orm';
import { Router } from 'express';
import { restaurantSettings } from '../db/schema.js';
import { logAudit } from '../utils/audit.js';
import { ApiError, asyncHandler } from '../utils/http.js';

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const VALID_MODES = new Set(['AUTO', 'OPEN', 'CLOSED']);

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function computeIsOpenNow(openTime, closeTime, statusMode, now = new Date()) {
  if (statusMode === 'OPEN') return true;
  if (statusMode === 'CLOSED') return false;
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const openMins = toMinutes(openTime);
  const closeMins = toMinutes(closeTime);
  if (closeMins <= openMins) {
    return currentMins >= openMins || currentMins < closeMins;
  }
  return currentMins >= openMins && currentMins < closeMins;
}

async function ensureSettingsRow(db) {
  const rows = await db.select().from(restaurantSettings).limit(1);
  if (rows.length > 0) return rows[0];
  const [created] = await db
    .insert(restaurantSettings)
    .values({
      restaurantName: 'Darbar-e-Khaas',
      openTime: '11:00',
      closeTime: '23:30',
      statusMode: 'AUTO',
    })
    .returning();
  return created;
}

function serializeSettings(row) {
  return {
    ...row,
    isOpenNow: computeIsOpenNow(row.openTime, row.closeTime, row.statusMode),
  };
}

export function createSettingsRouter(db, auth, io) {
  const router = Router();

  // GET /api/settings (public so Login & Guest Portal can show open/close hours)
  router.get(
    '/settings',
    asyncHandler(async (req, res) => {
      const row = await ensureSettingsRow(db);
      res.json(serializeSettings(row));
    })
  );

  // PATCH /api/settings (ADMIN, MANAGER)
  router.patch(
    '/settings',
    auth.requireAuth,
    auth.requireRole('ADMIN', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const current = await ensureSettingsRow(db);
      const openTime =
        req.body.openTime !== undefined ? String(req.body.openTime).trim() : current.openTime;
      const closeTime =
        req.body.closeTime !== undefined ? String(req.body.closeTime).trim() : current.closeTime;
      const statusMode =
        req.body.statusMode !== undefined
          ? String(req.body.statusMode).trim().toUpperCase()
          : current.statusMode;

      if (!TIME_RE.test(openTime) || !TIME_RE.test(closeTime)) {
        throw new ApiError(400, 'Opening and closing times must use 24h HH:MM format');
      }
      if (!VALID_MODES.has(statusMode)) {
        throw new ApiError(400, 'statusMode must be AUTO, OPEN, or CLOSED');
      }

      const [updated] = await db
        .update(restaurantSettings)
        .set({
          openTime,
          closeTime,
          statusMode,
          updatedAt: new Date(),
        })
        .where(eq(restaurantSettings.settingId, current.settingId))
        .returning();

      await logAudit(db, {
        userId: req.user.userId,
        action: 'HOURS_UPDATED',
        entity: 'RESTAURANT_SETTINGS',
        details: `Updated hours to ${openTime}–${closeTime} (${statusMode})`,
      });

      const payload = serializeSettings(updated);
      io.emit('SETTINGS_UPDATED', payload);
      res.json(payload);
    })
  );

  return router;
}
