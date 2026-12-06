import { Router } from 'express';
import { createAdminController } from '../controllers/admin.controller.ts';
import type { DatabaseRepository } from '../database/repository.ts';
import { requireAdmin } from '../middleware/auth.ts';
import { authLimiter } from '../middleware/security.ts';
import type { SyncService } from '../services/sync.service.ts';

export function createAdminRouter(repo?: DatabaseRepository, sync?: SyncService): Router {
  const router = Router();
  const ctrl = createAdminController(repo, sync);

  router.get('/auth-status', ctrl.authStatus);
  router.post('/bootstrap', authLimiter, ctrl.bootstrap);
  router.post('/login', authLimiter, ctrl.login);
  router.post('/logout', requireAdmin(['superadmin', 'moderator'], repo), ctrl.logout);

  router.get('/dashboard', requireAdmin(['superadmin', 'moderator'], repo), ctrl.dashboard);
  router.get('/providers', requireAdmin(['superadmin', 'moderator'], repo), ctrl.providers);
  router.patch('/providers/:id', requireAdmin(['superadmin'], repo), ctrl.patchProvider);
  router.get('/sync-logs', requireAdmin(['superadmin', 'moderator'], repo), ctrl.syncLogs);
  router.get('/settings', requireAdmin(['superadmin', 'moderator'], repo), ctrl.getSettings);
  router.patch('/settings', requireAdmin(['superadmin'], repo), ctrl.patchSettings);
  router.post('/sync', requireAdmin(['superadmin'], repo), ctrl.triggerSync);

  router.get('/numbers', requireAdmin(['superadmin', 'moderator'], repo), ctrl.listNumbers);
  router.patch('/numbers/:id', requireAdmin(['superadmin', 'moderator'], repo), ctrl.patchNumber);
  router.delete('/numbers/:id', requireAdmin(['superadmin'], repo), ctrl.deleteNumber);

  router.get('/messages', requireAdmin(['superadmin', 'moderator'], repo), ctrl.listMessages);
  router.delete('/messages/:id', requireAdmin(['superadmin', 'moderator'], repo), ctrl.deleteMessage);

  router.get('/removal-requests', requireAdmin(['superadmin', 'moderator'], repo), ctrl.listRemovalRequests);
  router.post('/removal-requests', requireAdmin(['superadmin', 'moderator'], repo), ctrl.handleRemovalRequests);
  router.post('/cleanup', requireAdmin(['superadmin'], repo), ctrl.runCleanup);

  return router;
}
