import type { Request, Response } from 'express';
import { z } from 'zod';
import { db, type DatabaseRepository } from '../database/repository.ts';
import {
  clearSessionCookie,
  extractSessionToken,
  isDemoAdminMode,
  setSessionCookie,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { syncService, type SyncService } from '../services/sync.service.ts';
import { signSessionToken, verifyPassword, verifySessionToken } from '../utils/crypto.ts';

const loginSchema = z.object({
  username: z.string().trim().min(2).max(64),
  password: z.string().min(6).max(128),
});

const bootstrapSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username may contain letters, numbers, dots, underscores, and hyphens only.'),
  password: z.string().min(10, 'Administrator password must be at least 10 characters.').max(128),
});

const patchProviderSchema = z.object({
  enabled: z.boolean().optional(),
  checkHealth: z.boolean().optional(),
});

const settingsPatchSchema = z.object({
  numberSyncIntervalSec: z.coerce.number().int().min(60).max(86400).optional(),
  messageRefreshIntervalSec: z.coerce.number().int().min(5).max(300).optional(),
  healthCheckIntervalSec: z.coerce.number().int().min(120).max(86400).optional(),
  retentionDays: z.coerce.number().int().min(1).max(365).optional(),
  paginationLimit: z.coerce.number().int().min(6).max(100).optional(),
  publicVisibility: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
  demoMode: z.boolean().optional(),
});

const removalActionSchema = z.object({
  requestId: z.string().min(3).max(64).optional(),
  action: z.enum(['approve', 'reject']).optional(),
  messageId: z.string().min(3).max(64).optional(),
  reason: z.string().trim().min(5).max(500).optional(),
});

const numberPatchSchema = z.object({
  status: z.enum(['active', 'archived', 'unavailable']),
});

export function createAdminController(repo: DatabaseRepository = db, sync: SyncService = syncService) {
  return {
    authStatus(req: Request, res: Response) {
      const token = extractSessionToken(req);
      const session = token ? verifySessionToken(token) : null;
      if (session) {
        return res.json({
          initialized: repo.hasAnyAdmin(),
          authenticated: true,
          demoAdminMode: false,
          admin: { username: session.username, role: session.role },
        });
      }

      const demoAdmin = isDemoAdminMode(repo);
      return res.json({
        initialized: repo.hasAnyAdmin(),
        authenticated: demoAdmin,
        demoAdminMode: demoAdmin,
        admin: demoAdmin ? { username: 'demo-admin', role: 'superadmin' } : null,
      });
    },

    bootstrap(req: Request, res: Response) {
      if (repo.hasAnyAdmin()) {
        return res.status(403).json({ error: 'Administrator account is already initialized.' });
      }
      const parsed = bootstrapSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid administrator setup input.',
        });
      }

      const admin = repo.createAdmin(parsed.data.username, parsed.data.password, 'superadmin');
      repo.recordAudit(admin.username, 'ADMIN_BOOTSTRAP', 'Admin', admin.id, 'Initialized first administrator account');

      const token = signSessionToken({
        adminId: admin.id,
        username: admin.username,
        role: admin.role,
      });
      setSessionCookie(req, res, token);

      return res.status(201).json({
        admin: { id: admin.id, username: admin.username, role: admin.role },
      });
    },

    login(req: Request, res: Response) {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Username and password are required.' });
      }

      if (!repo.hasAnyAdmin()) {
        return res.status(409).json({
          error: 'No administrator account exists yet. Complete initial admin setup first.',
          needsBootstrap: true,
        });
      }

      const admin = repo.findAdminByUsername(parsed.data.username);
      if (!admin || !verifyPassword(parsed.data.password, admin.passwordHash)) {
        return res.status(401).json({ error: 'Invalid administrator credentials.' });
      }

      const token = signSessionToken({
        adminId: admin.id,
        username: admin.username,
        role: admin.role,
      });
      setSessionCookie(req, res, token);
      repo.recordAudit(admin.username, 'ADMIN_LOGIN', 'Session', admin.id, 'Signed in to admin console');

      return res.json({
        admin: { id: admin.id, username: admin.username, role: admin.role },
      });
    },

    logout(req: AuthenticatedRequest, res: Response) {
      if (req.admin) {
        repo.recordAudit(req.admin.username, 'ADMIN_LOGOUT', 'Session', req.admin.adminId, 'Signed out');
      }
      clearSessionCookie(req, res);
      return res.json({ ok: true });
    },

    dashboard(_req: AuthenticatedRequest, res: Response) {
      const settings = repo.getSettings();
      const stats = repo.getStatistics(true);
      const liveStats = repo.getStatistics(false);
      return res.json({
        stats,
        liveStats,
        settings,
        providers: repo.listProviders(),
        recentLogs: repo.listSyncLogs(12),
        auditLogs: repo.listAuditLogs(15),
        pendingRemovals: repo.listRemovalRequests().filter((r) => r.status === 'pending'),
      });
    },

    providers(_req: AuthenticatedRequest, res: Response) {
      return res.json({ providers: repo.listProviders() });
    },

    async patchProvider(req: AuthenticatedRequest, res: Response) {
      const id = String(req.params.id || '').trim();
      const parsed = patchProviderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid provider update payload.' });
      }

      const existing = repo.getProviderById(id);
      if (!existing) {
        return res.status(404).json({ error: 'Provider not found.' });
      }

      // Prevent enabling SMSRiver unless an authorized official API exists
      if (existing.slug === 'smsriver' && parsed.data.enabled === true) {
        return res.status(422).json({
          error:
            'SMSRiver cannot be enabled because it does not provide an official unauthenticated public API.',
        });
      }

      if (parsed.data.enabled !== undefined) {
        const nextStatus = parsed.data.enabled
          ? existing.isDemo
            ? 'operational'
            : existing.status === 'disabled'
              ? 'operational'
              : existing.status
          : 'disabled';

        repo.updateProvider(id, {
          enabled: parsed.data.enabled,
          status: nextStatus,
        });

        if (existing.isDemo && parsed.data.enabled) {
          repo.ensureDemoDataLoaded();
          repo.updateSettings({ demoMode: true });
        }

        repo.recordAudit(
          req.admin!.username,
          parsed.data.enabled ? 'ENABLE_PROVIDER' : 'DISABLE_PROVIDER',
          'Provider',
          id,
          `Set ${existing.name} enabled=${parsed.data.enabled}`
        );
      }

      if (parsed.data.checkHealth) {
        await sync.checkAllProviderHealth();
        repo.recordAudit(req.admin!.username, 'CHECK_PROVIDER_HEALTH', 'Provider', id, `Checked health for ${existing.name}`);
      }

      return res.json({ provider: repo.getProviderById(id) });
    },

    syncLogs(_req: AuthenticatedRequest, res: Response) {
      return res.json({ logs: repo.listSyncLogs(50) });
    },

    getSettings(_req: AuthenticatedRequest, res: Response) {
      return res.json({ settings: repo.getSettings() });
    },

    patchSettings(req: AuthenticatedRequest, res: Response) {
      const parsed = settingsPatchSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid system settings values.', issues: parsed.error.flatten() });
      }

      const updated = repo.updateSettings(parsed.data);
      if (parsed.data.demoMode === true) {
        repo.ensureDemoDataLoaded();
      } else if (parsed.data.demoMode === false) {
        const demoProv = repo.getProviderBySlug('demo');
        if (demoProv) {
          repo.updateProvider(demoProv.id, { enabled: false, status: 'disabled' });
        }
      }

      repo.recordAudit(
        req.admin!.username,
        'UPDATE_SETTINGS',
        'AppSetting',
        'system',
        `Updated settings: ${Object.keys(parsed.data).join(', ')}`
      );

      return res.json({ settings: updated });
    },

    async triggerSync(req: AuthenticatedRequest, res: Response) {
      const providerId = typeof req.body?.providerId === 'string' ? req.body.providerId.trim() : '';
      if (providerId) {
        const prov = repo.getProviderById(providerId);
        if (!prov) {
          return res.status(404).json({ error: 'Provider not found.' });
        }
        const summary = await sync.syncProviderById(providerId);
        repo.recordAudit(
          req.admin!.username,
          'MANUAL_SYNC_PROVIDER',
          'Provider',
          providerId,
          `Synced ${prov.name}: ${summary.status} (${summary.numbersFetched} numbers, ${summary.messagesFetched} messages)`
        );
        return res.json({ results: [summary] });
      }

      const results = await sync.syncAllEnabledProviders({ includeInitialMessages: true });
      repo.recordAudit(req.admin!.username, 'MANUAL_SYNC_ALL', 'System', 'all', `Triggered synchronization across enabled providers`);
      return res.json({ results });
    },

    listNumbers(req: AuthenticatedRequest, res: Response) {
      const page = Number(req.query.page || 1);
      const limit = Number(req.query.limit || 25);
      const data = repo.queryNumbers({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        country: typeof req.query.country === 'string' ? req.query.country : undefined,
        provider: typeof req.query.provider === 'string' ? req.query.provider : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : 'all',
        sort: 'newest',
        page: Number.isFinite(page) ? page : 1,
        limit: Number.isFinite(limit) ? limit : 25,
        includeDemo: true,
        includeArchived: true,
      });
      return res.json(data);
    },

    patchNumber(req: AuthenticatedRequest, res: Response) {
      const id = String(req.params.id || '').trim();
      const parsed = numberPatchSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid status value.' });
      }
      const updated = repo.updateNumberStatus(id, parsed.data.status);
      if (!updated) {
        return res.status(404).json({ error: 'Phone number not found.' });
      }
      repo.recordAudit(req.admin!.username, 'UPDATE_NUMBER_STATUS', 'PhoneNumber', id, `Status set to ${parsed.data.status}`);
      return res.json({ number: updated });
    },

    deleteNumber(req: AuthenticatedRequest, res: Response) {
      const id = String(req.params.id || '').trim();
      const ok = repo.deletePhoneNumber(id);
      if (!ok) {
        return res.status(404).json({ error: 'Phone number not found.' });
      }
      repo.recordAudit(req.admin!.username, 'DELETE_NUMBER', 'PhoneNumber', id, 'Removed phone number record');
      return res.json({ ok: true });
    },

    listMessages(_req: AuthenticatedRequest, res: Response) {
      return res.json({ messages: repo.listRecentMessages(80, true) });
    },

    deleteMessage(req: AuthenticatedRequest, res: Response) {
      const id = String(req.params.id || '').trim();
      const ok = repo.deleteMessage(id);
      if (!ok) {
        return res.status(404).json({ error: 'Message not found.' });
      }
      repo.recordAudit(req.admin!.username, 'DELETE_MESSAGE', 'Message', id, 'Deleted published SMS message');
      return res.json({ ok: true });
    },

    listRemovalRequests(_req: AuthenticatedRequest, res: Response) {
      return res.json({ requests: repo.listRemovalRequests() });
    },

    handleRemovalRequests(req: AuthenticatedRequest, res: Response) {
      const parsed = removalActionSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid removal request payload.' });
      }

      if (parsed.data.requestId && parsed.data.action) {
        const nextStatus = parsed.data.action === 'approve' ? 'approved' : 'rejected';
        const resolved = repo.resolveRemovalRequest(parsed.data.requestId, nextStatus);
        if (!resolved) {
          return res.status(404).json({ error: 'Removal request not found.' });
        }
        repo.recordAudit(
          req.admin!.username,
          `REMOVAL_${nextStatus.toUpperCase()}`,
          'RemovalRequest',
          parsed.data.requestId,
          `Resolved removal request (${nextStatus})`
        );
        return res.json({ request: resolved });
      }

      if (parsed.data.messageId && parsed.data.reason) {
        const created = repo.createRemovalRequest(parsed.data.messageId, parsed.data.reason);
        if (!created) {
          return res.status(404).json({ error: 'Message not found.' });
        }
        repo.recordAudit(req.admin!.username, 'CREATE_REMOVAL_REQUEST', 'RemovalRequest', created.id, parsed.data.reason);
        return res.status(201).json({ request: created });
      }

      return res.status(400).json({ error: 'Specify requestId+action or messageId+reason.' });
    },

    runCleanup(req: AuthenticatedRequest, res: Response) {
      const deletedCount = sync.runRetentionCleanup();
      repo.recordAudit(req.admin!.username, 'RETENTION_CLEANUP', 'Message', 'expired', `Removed ${deletedCount} expired messages`);
      return res.json({ deletedCount });
    },
  };
}
