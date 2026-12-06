import { db } from '../database/repository.ts';
import { syncService } from '../services/sync.service.ts';

let syncTimer: NodeJS.Timeout | null = null;
let healthTimer: NodeJS.Timeout | null = null;
let cleanupTimer: NodeJS.Timeout | null = null;
let started = false;

export function startScheduler(): void {
  if (started || process.env.NODE_ENV === 'test') return;
  started = true;

  const settings = db.getSettings();

  // Trigger initial background synchronization shortly after server boot
  setTimeout(() => {
    void syncService.syncAllEnabledProviders({ includeInitialMessages: true }).catch((err) => {
      console.error('Initial sync error:', err);
    });
  }, 300);

  const syncMs = Math.max(60, settings.numberSyncIntervalSec) * 1000;
  syncTimer = setInterval(() => {
    void syncService.syncAllEnabledProviders({ includeInitialMessages: true }).catch((err) => {
      console.error('Scheduled sync error:', err);
    });
  }, syncMs);

  const healthMs = Math.max(120, settings.healthCheckIntervalSec) * 1000;
  healthTimer = setInterval(() => {
    void syncService.checkAllProviderHealth().catch((err) => {
      console.error('Health check error:', err);
    });
  }, healthMs);

  // Daily cleanup of expired messages
  cleanupTimer = setInterval(() => {
    try {
      syncService.runRetentionCleanup();
    } catch (err) {
      console.error('Retention cleanup error:', err);
    }
  }, 86_400_000);
}

export function stopScheduler(): void {
  if (syncTimer) clearInterval(syncTimer);
  if (healthTimer) clearInterval(healthTimer);
  if (cleanupTimer) clearInterval(cleanupTimer);
  syncTimer = null;
  healthTimer = null;
  cleanupTimer = null;
  started = false;
}
