import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export type UserRole = 'operator' | 'engineer' | 'manager' | 'integrator';

export interface JwtPayload {
  userId: string;
  tenantId: string;
  role: UserRole;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET || 'change-me';

// ─── Auth Middleware ──────────────────────────────────────────────────────

export const authenticate = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing token', code: 'UNAUTHORIZED' });
  }

  const token = authHeader.slice(7);
  try {
    req.user = jwt.verify(token, JWT_SECRET) as JwtPayload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token', code: 'TOKEN_INVALID' });
  }
};

// ─── RBAC Role Hierarchy ──────────────────────────────────────────────────
// Each role includes the permissions of all roles below it.
// integrator > manager > engineer > operator

const ROLE_HIERARCHY: Record<UserRole, number> = {
  operator: 1,
  engineer: 2,
  manager: 3,
  integrator: 4,
};

/**
 * Require a minimum role level. E.g. requireRole('engineer') allows
 * engineers, managers, and integrators, but not operators.
 */
export const requireRole = (minRole: UserRole) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated', code: 'UNAUTHORIZED' });
    }
    const userLevel = ROLE_HIERARCHY[req.user.role] ?? 0;
    const requiredLevel = ROLE_HIERARCHY[minRole];
    if (userLevel < requiredLevel) {
      return res.status(403).json({
        error: `Role '${minRole}' or above required`,
        code: 'FORBIDDEN',
      });
    }
    next();
  };
};

// ─── JWT helpers ──────────────────────────────────────────────────────────

export const signAccessToken = (payload: JwtPayload): string =>
  jwt.sign(payload, JWT_SECRET, { expiresIn: '15m' });

export const signRefreshToken = (payload: Pick<JwtPayload, 'userId' | 'tenantId'>): string =>
  jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
