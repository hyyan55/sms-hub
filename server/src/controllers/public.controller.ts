import type { Request, Response } from 'express';
import { z } from 'zod';
import { db, type DatabaseRepository } from '../database/repository.ts';
import { syncService, type SyncService } from '../services/sync.service.ts';

const numbersQuerySchema = z.object({
  search: z.string().max(80).optional(),
  country: z.string().max(32).optional(),
  provider: z.string().max(40).optional(),
  status: z.enum(['active', 'archived', 'unavailable', 'all']).optional(),
  sort: z.enum(['newest', 'messages', 'updated']).optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const messagesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  refresh: z.enum(['true', 'false']).optional(),
});

const removalRequestBodySchema = z.object({
  messageId: z.string().min(3).max(64),
  reason: z.string().trim().min(5).max(500),
});

export function createPublicController(repo: DatabaseRepository = db, sync: SyncService = syncService) {
  function shouldIncludeDemo(req: Request): boolean {
    const settings = repo.getSettings();
    return settings.demoMode || req.query.demo === 'true';
  }

  return {
    health(_req: Request, res: Response) {
      const settings = repo.getSettings();
      return res.json({
        status: 'ok',
        service: 'sms-hub',
        maintenanceMode: settings.maintenanceMode,
        timestamp: new Date().toISOString(),
      });
    },

    publicConfig(req: Request, res: Response) {
      const settings = repo.getSettings();
      const includeDemo = shouldIncludeDemo(req);
      return res.json({
        siteName: 'SMS HUB',
        messageRefreshIntervalSec: settings.messageRefreshIntervalSec,
        paginationLimit: settings.paginationLimit,
        maintenanceMode: settings.maintenanceMode,
        publicVisibility: settings.publicVisibility,
        demoMode: includeDemo,
      });
    },

    countries(req: Request, res: Response) {
      const settings = repo.getSettings();
      if (!settings.publicVisibility) {
        return res.json({ countries: [], demoMode: false });
      }
      const includeDemo = shouldIncludeDemo(req);
      const countries = repo.listCountries(includeDemo);
      return res.json({
        countries,
        demoMode: includeDemo,
      });
    },

    numbers(req: Request, res: Response) {
      const settings = repo.getSettings();
      if (!settings.publicVisibility) {
        return res.json({
          items: [],
          pagination: { page: 1, limit: settings.paginationLimit, total: 0, totalPages: 1 },
          demoMode: false,
        });
      }

      const parsed = numbersQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid query parameters.', issues: parsed.error.flatten() });
      }

      const includeDemo = shouldIncludeDemo(req);
      const data = repo.queryNumbers({
        ...parsed.data,
        limit: parsed.data.limit ?? settings.paginationLimit,
        includeDemo,
      });

      return res.json({
        ...data,
        demoMode: includeDemo,
      });
    },

    numberDetail(req: Request, res: Response) {
      const id = String(req.params.id || '').trim();
      if (!id || id.length > 64) {
        return res.status(400).json({ error: 'Invalid number identifier.' });
      }
      const details = repo.getNumberDetails(id);
      if (!details) {
        return res.status(404).json({ error: 'Phone number not found.' });
      }

      return res.json({
        number: {
          id: details.id,
          number: details.number,
          maskedNumber: details.maskedNumber,
          status: details.status,
          isDemo: details.isDemo,
          lastSeenAt: details.lastSeenAt,
          updatedAt: details.updatedAt,
          messageCount: details.messageCount,
          country: details.country,
          provider: {
            id: details.provider.id,
            name: details.provider.name,
            slug: details.provider.slug,
            status: details.provider.status,
            lastSyncAt: details.provider.lastSyncAt,
            isDemo: details.provider.isDemo,
          },
        },
      });
    },

    async numberMessages(req: Request, res: Response) {
      const id = String(req.params.id || '').trim();
      if (!id || id.length > 64) {
        return res.status(400).json({ error: 'Invalid number identifier.' });
      }

      const parsed = messagesQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid pagination parameters.' });
      }

      const details = repo.getNumberDetails(id);
      if (!details) {
        return res.status(404).json({ error: 'Phone number not found.' });
      }

      if (parsed.data.refresh !== 'false' && !details.isDemo) {
        await sync.refreshInboxMessages(id);
      }

      const messages = repo.listMessagesForNumber(id, parsed.data.page ?? 1, parsed.data.limit ?? 30);
      const refreshedDetails = repo.getNumberDetails(id);

      return res.json({
        ...messages,
        lastSyncAt: refreshedDetails?.provider.lastSyncAt ?? details.lastSeenAt,
        isDemo: details.isDemo,
      });
    },

    providers(req: Request, res: Response) {
      const includeDemo = shouldIncludeDemo(req);
      const list = repo
        .listProviders()
        .filter((p) => includeDemo || !p.isDemo)
        .map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          website: p.website,
          enabled: p.enabled,
          status: p.status,
          statusReason: p.statusReason,
          lastSyncAt: p.lastSyncAt,
          isDemo: p.isDemo,
        }));
      return res.json({ providers: list });
    },

    statistics(req: Request, res: Response) {
      const includeDemo = shouldIncludeDemo(req);
      const stats = repo.getStatistics(includeDemo);
      return res.json({
        ...stats,
        demoMode: includeDemo,
      });
    },

    systemStatus(req: Request, res: Response) {
      const settings = repo.getSettings();
      const includeDemo = shouldIncludeDemo(req);
      const providers = repo.listProviders().filter((p) => includeDemo || !p.isDemo);
      const operationalCount = providers.filter((p) => p.enabled && p.status === 'operational').length;

      return res.json({
        status: settings.maintenanceMode
          ? 'maintenance'
          : operationalCount > 0
            ? 'operational'
            : 'degraded',
        maintenanceMode: settings.maintenanceMode,
        demoMode: includeDemo,
        activeProviders: operationalCount,
        totalProviders: providers.length,
        latestSyncAt: repo.getStatistics(includeDemo).latestSyncAt,
        providers: providers.map((p) => ({
          name: p.name,
          slug: p.slug,
          enabled: p.enabled,
          status: p.status,
          statusReason: p.statusReason,
          lastSyncAt: p.lastSyncAt,
          isDemo: p.isDemo,
        })),
      });
    },

    submitRemovalRequest(req: Request, res: Response) {
      const parsed = removalRequestBodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Please provide a valid message ID and removal reason (min 5 characters).' });
      }
      const created = repo.createRemovalRequest(parsed.data.messageId, parsed.data.reason);
      if (!created) {
        return res.status(404).json({ error: 'Target message not found.' });
      }
      return res.status(201).json({
        request: created,
        message: 'Removal request submitted for administrator review.',
      });
    },
  };
}
