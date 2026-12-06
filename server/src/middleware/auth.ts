import type { NextFunction, Request, Response } from 'express';
import { db, type DatabaseRepository } from '../database/repository.ts';
import { verifySessionToken, type SessionPayload } from '../utils/crypto.ts';

export const SESSION_COOKIE_NAME = 'smshub_session';

export interface AuthenticatedRequest extends Request {
  admin?: SessionPayload;
}

export function isDemoAdminMode(repo: DatabaseRepository = db): boolean {
  const settings = repo.getSettings();
  const hasEnvAdmin = Boolean(process.env.ADMIN_USERNAME?.trim() && process.env.ADMIN_PASSWORD_HASH?.trim());
  return settings.demoMode && !hasEnvAdmin;
}

export function extractSessionToken(req: Request): string | null {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=43200; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=43200; HttpOnly; SameSite=Lax`
    );
  }
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
    );
  }
}

export function verifyCsrfForCookieMutation(req: Request): boolean {
  const hasCookieAuth = Boolean(req.cookies?.[SESSION_COOKIE_NAME]);
  if (!hasCookieAuth) return true;

  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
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

    // In Demo Mode without configured admin credentials, provide safe sandbox admin access
    if (isDemoAdminMode(repo)) {
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && req.headers.origin) {
        const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
        try {
          if (host && new URL(req.headers.origin).host !== host && req.headers['x-requested-with'] !== 'XMLHttpRequest') {
            return res.status(403).json({ error: 'CSRF validation failed.' });
          }
        } catch {
          return res.status(403).json({ error: 'Invalid request origin.' });
        }
      }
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
