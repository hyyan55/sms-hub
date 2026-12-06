import cors from 'cors';
import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';

export function buildHelmetMiddleware() {
  return helmet({
    // Preview environment renders inside an iframe; keep X-Content-Type-Options, Referrer-Policy, etc.
    frameguard: false,
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });
}

export function buildCorsMiddleware() {
  const allowedOrigins = new Set<string>();
  if (process.env.CLIENT_URL) allowedOrigins.add(process.env.CLIENT_URL.replace(/\/$/, ''));
  if (process.env.APP_URL) allowedOrigins.add(process.env.APP_URL.replace(/\/$/, ''));

  return cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server / supertest requests without Origin header
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) return callback(null, true);
      try {
        const parsed = new URL(origin);
        if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
          return callback(null, true);
        }
        if (parsed.hostname.endsWith('.run.app') || parsed.hostname.endsWith('.onrender.com') || parsed.hostname.endsWith('.pages.dev')) {
          return callback(null, true);
        }
      } catch {
        return callback(new Error('Invalid CORS origin'));
      }
      return callback(new Error('Origin not allowed by CORS policy'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });
}

export const publicApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait 15 minutes.' },
});

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof Error && err.message.includes('CORS')) {
    return res.status(403).json({ error: 'Cross-origin request blocked.' });
  }
  console.error('Unhandled server error:', err);
  return res.status(500).json({ error: 'An internal server error occurred.' });
}
