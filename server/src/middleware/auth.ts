import type { NextFunction, Request, Response } from 'express';
import { db, type DatabaseRepository } from '../database/repository.ts';
import { verifySessionToken, type SessionPayload } from '../utils/crypto.ts';

export const SESSION_COOKIE_NAME = 'smshub_session';

export interface AuthenticatedRequest extends Request {
  admin?: SessionPayload;
}

/**
 * Passwordless demo administration is intentionally limited to local development.
 * A deployed instance must always use the one-time administrator bootstrap flow.
 */
export function isDemoAdminMode(repo: DatabaseRepository = db): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  const settings = repo.getSettings();
  const hasEnvAdmin = Boolean(process.env.ADMIN_USERNAME?.trim() && process.env.ADMIN_PASSWORD_HASH?.trim());
  return settings.demoMode && !hasEnvAdmin;
}

export function extractSessionToken(req: Request): string | null {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) return cookieToken;
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) return authHeader.slice(7).trim();
  return null;
}

export function setSessionCookie(_req: Request, res: Response, token: string): void {
  const secure = process.env.NODE_ENV === 'production';
  res.cookie(SESSION_COOKIE_NAME, token, {
    path: '/',
    maxAge: 12 * 60 * 60 * 1000,
    httpOnly: true,
    secure,
    sameSite: 'lax',
  });
}

export function clearSessionCookie(_req: Request, res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  });
}

export function verifyCsrfForCookieMutation(req: Request): boolean {
  if (!req.cookies?.[SESSION_COOKIE_NAME]) return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (!origin || !host) return req.headers['x-requested-with'] === 'XMLHttpRequest';
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function requireAdmin(
  roles: Array<'superadmin' | 'moderator'> = ['superadmin', 'moderator'],
  repo: DatabaseRepository = db
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const token = extractSessionToken(req);
    const session = token ? verifySessionToken(token) : null;

    if (session) {
      if (!roles.includes(session.role)) {
        return res.status(403).json({ error: 'Insufficient permissions for this action.' });
      }
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !verifyCsrfForCookieMutation(req)) {
        return res.status(403).json({ error: 'CSRF validation failed.' });
      }
      req.admin = session;
      return next();
    }

    // Local-only sandbox convenience. Never grant anonymous admin access in production.
    if (isDemoAdminMode(repo)) {
      req.admin = {
        adminId: 'demo_admin',
        username: 'demo-admin',
        role: 'superadmin',
        exp: Date.now() + 3_600_000,
      };
      return next();
    }

    return res.status(401).json({ error: 'Authentication required.' });
  };
}
