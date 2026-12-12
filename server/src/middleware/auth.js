import { eq } from 'drizzle-orm';
import jwt from 'jsonwebtoken';
import { usersMaster } from '../db/schema.js';
import { ApiError, asyncHandler } from '../utils/http.js';

const JWT_SECRET = process.env.JWT_SECRET || 'grand-gourmet-dev-jwt-secret';

export function signToken(user) {
  return jwt.sign(
    {
      userId: user.userId,
      username: user.username,
      name: user.name,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: '12h' }
  );
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

export function createAuthMiddleware(db) {
  const requireAuth = asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      throw new ApiError(401, 'Authentication required');
    }

    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch {
      throw new ApiError(401, 'Invalid or expired authentication token');
    }

    const [user] = await db
      .select()
      .from(usersMaster)
      .where(eq(usersMaster.userId, Number(payload.userId)))
      .limit(1);

    if (!user || !user.active) {
      throw new ApiError(401, 'Account is inactive or no longer exists');
    }

    req.user = sanitizeUser(user);
    next();
  });

  const optionalAuth = asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      return next();
    }
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const [user] = await db
        .select()
        .from(usersMaster)
        .where(eq(usersMaster.userId, Number(payload.userId)))
        .limit(1);
      if (user && user.active) {
        req.user = sanitizeUser(user);
      }
    } catch {
      // Ignore invalid optional token
    }
    next();
  });

  const requireRole = (...allowedRoles) => (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, `Access denied for role ${req.user.role}`));
    }
    next();
  };

  return { requireAuth, optionalAuth, requireRole };
}
