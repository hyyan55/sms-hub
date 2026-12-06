import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import { db, type DatabaseRepository } from './database/repository.ts';
import {
  buildCorsMiddleware,
  buildHelmetMiddleware,
  errorHandler,
  publicApiLimiter,
} from './middleware/security.ts';
import { createAdminRouter } from './routes/admin.routes.ts';
import { createPublicRouter } from './routes/public.routes.ts';
import { syncService, type SyncService } from './services/sync.service.ts';

export function createApiApp(options: { repo?: DatabaseRepository; sync?: SyncService } = {}): Express {
  const repo = options.repo ?? db;
  const sync = options.sync ?? syncService;

  const app = express();
  app.set('trust proxy', 1);

  app.use(buildHelmetMiddleware());
  app.use(buildCorsMiddleware());
  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());

  // SEO Endpoints: robots.txt and dynamic sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const baseUrl =
      process.env.APP_URL?.replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl =
      process.env.APP_URL?.replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const staticRoutes = ['', '/countries', '/numbers', '/about', '/privacy', '/terms', '/contact'];
    const settings = repo.getSettings();
    const { items } = repo.queryNumbers({
      limit: 50,
      includeDemo: settings.demoMode,
    });

    const urls = [
      ...staticRoutes.map((route) => ({
        loc: `${baseUrl}${route || '/'}`,
        changefreq: route === '' || route === '/numbers' ? 'hourly' : 'monthly',
      })),
      ...items.map((n) => ({
        loc: `${baseUrl}/number/${encodeURIComponent(n.id)}`,
        changefreq: 'always',
      })),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u) =>
          `  <url>\n    <loc>${u.loc.replace(/&/g, '&amp;')}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n  </url>`
      )
      .join('\n')}\n</urlset>`;

    res.type('application/xml').send(xml);
  });

  app.use('/api', publicApiLimiter);
  app.use('/api', createPublicRouter(repo, sync));
  app.use('/api/admin', createAdminRouter(repo, sync));

  // Unmatched API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}
