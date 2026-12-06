import { Router } from 'express';
import { createPublicController } from '../controllers/public.controller.ts';
import type { DatabaseRepository } from '../database/repository.ts';
import type { SyncService } from '../services/sync.service.ts';

export function createPublicRouter(repo?: DatabaseRepository, sync?: SyncService): Router {
  const router = Router();
  const ctrl = createPublicController(repo, sync);

  router.get('/health', ctrl.health);
  router.get('/public/config', ctrl.publicConfig);
  router.get('/countries', ctrl.countries);
  router.get('/numbers', ctrl.numbers);
  router.get('/numbers/:id', ctrl.numberDetail);
  router.get('/numbers/:id/messages', ctrl.numberMessages);
  router.get('/providers', ctrl.providers);
  router.get('/statistics', ctrl.statistics);
  router.get('/system/status', ctrl.systemStatus);
  router.post('/removal-requests', ctrl.submitRemovalRequest);

  return router;
}
