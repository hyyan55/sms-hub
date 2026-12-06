import { db, type DatabaseRepository } from '../database/repository.ts';
import { providerRegistry, type ProviderRegistry } from '../providers/provider.registry.ts';
import type { ProviderRecord } from '../types/models.ts';

export interface SyncRunSummary {
  providerSlug: string;
  status: 'success' | 'partial' | 'failed' | 'skipped';
  numbersFetched: number;
  messagesFetched: number;
  error: string | null;
}

export class SyncService {
  private readonly repo: DatabaseRepository;
  private readonly registry: ProviderRegistry;
  private activeFullSync: Promise<SyncRunSummary[]> | null = null;
  private readonly numberRefreshCache = new Map<string, number>();
  private readonly numberRefreshInFlight = new Map<string, Promise<number>>();

  constructor(repo: DatabaseRepository = db, registry: ProviderRegistry = providerRegistry) {
    this.repo = repo;
    this.registry = registry;
  }

  async syncAllEnabledProviders(options: { includeInitialMessages?: boolean } = {}): Promise<SyncRunSummary[]> {
    if (this.activeFullSync) {
      return this.activeFullSync;
    }

    const task = this.executeFullSync(options.includeInitialMessages ?? true);
    this.activeFullSync = task;
    try {
      return await task;
    } finally {
      this.activeFullSync = null;
    }
  }

  private async executeFullSync(includeInitialMessages: boolean): Promise<SyncRunSummary[]> {
    const providers = this.repo.listProviders();
    const summaries: SyncRunSummary[] = [];
    let totalLiveNumbers = 0;

    for (const prov of providers) {
      if (prov.isDemo) {
        if (this.repo.getSettings().demoMode) {
          this.repo.ensureDemoDataLoaded();
        }
        continue;
      }

      if (!prov.enabled) {
        summaries.push({
          providerSlug: prov.slug,
          status: 'skipped',
          numbersFetched: 0,
          messagesFetched: 0,
          error: prov.statusReason ?? 'Provider disabled',
        });
        continue;
      }

      const summary = await this.syncSingleProvider(prov, includeInitialMessages);
      summaries.push(summary);
      if (summary.status !== 'failed') {
        totalLiveNumbers += summary.numbersFetched;
      }
    }

    // Safe fallback: if no live numbers exist anywhere in DB after sync, load clearly labeled DEMO fixtures
    const liveStats = this.repo.getStatistics(false);
    if (totalLiveNumbers === 0 && liveStats.totalNumbers === 0) {
      this.repo.ensureDemoDataLoaded();
      this.repo.updateSettings({ demoMode: true });
    }

    return summaries;
  }

  async syncProviderById(providerId: string): Promise<SyncRunSummary> {
    const prov = this.repo.getProviderById(providerId);
    if (!prov) {
      throw new Error('Provider not found');
    }
    if (prov.isDemo) {
      this.repo.ensureDemoDataLoaded();
      return {
        providerSlug: prov.slug,
        status: 'success',
        numbersFetched: 5,
        messagesFetched: 6,
        error: null,
      };
    }
    return this.syncSingleProvider(prov, true);
  }

  private async syncSingleProvider(prov: ProviderRecord, includeInitialMessages: boolean): Promise<SyncRunSummary> {
    const adapter = this.registry.get(prov.slug);
    if (!adapter || !adapter.authorized) {
      const reason = !adapter
        ? 'No adapter registered for provider'
        : 'Provider requires authorization or does not expose a public API';
      this.repo.updateProvider(prov.id, {
        status: 'unavailable',
        lastError: reason,
        statusReason: reason,
      });
      return {
        providerSlug: prov.slug,
        status: 'failed',
        numbersFetched: 0,
        messagesFetched: 0,
        error: reason,
      };
    }

    const log = this.repo.createSyncLog(prov.id);
    let numbersFetched = 0;
    let messagesFetched = 0;
    const activeE164Set = new Set<string>();
    const partialErrors: string[] = [];

    try {
      const countries = await adapter.getCountries();
      if (countries.length === 0) {
        throw new Error('Provider returned zero available countries');
      }

      const persistedNumbers: Array<{ id: string; rawLocalNumber: string; callingCode: string }> = [];

      for (const c of countries) {
        const countryRec = this.repo.upsertCountry({
          name: c.name,
          isoCode: c.isoCode,
          callingCode: c.callingCode,
          flag: c.flag,
        });

        try {
          const numbers = await adapter.getNumbers(c.providerCountryCode);
          for (const n of numbers) {
            if (n.status !== 'active') continue;
            activeE164Set.add(n.number);
            const { record } = this.repo.upsertPhoneNumber({
              providerId: prov.id,
              countryId: countryRec.id,
              number: n.number,
              rawLocalNumber: n.rawLocalNumber,
              maskedNumber: n.maskedNumber,
              status: n.status,
              isDemo: false,
              lastSeenAt: n.lastSeenAt,
            });
            numbersFetched += 1;
            persistedNumbers.push({
              id: record.id,
              rawLocalNumber: record.rawLocalNumber,
              callingCode: countryRec.callingCode,
            });
          }
        } catch (countryErr) {
          partialErrors.push(
            `${c.isoCode}: ${countryErr instanceof Error ? countryErr.message : 'fetch error'}`
          );
        }

        // Respect rate limits between upstream requests
        await new Promise((r) => setTimeout(r, 150));
      }

      if (activeE164Set.size > 0) {
        this.repo.markMissingProviderNumbers(prov.id, activeE164Set);
      }

      if (includeInitialMessages && persistedNumbers.length > 0) {
        // Fetch initial messages for up to 15 active numbers per sync cycle to keep sync responsive
        for (const item of persistedNumbers.slice(0, 15)) {
          try {
            const msgs = await adapter.getMessages(item.rawLocalNumber, item.callingCode);
            messagesFetched += this.repo.upsertMessages(item.id, msgs.map((m) => ({ ...m, isDemo: false })));
          } catch (msgErr) {
            partialErrors.push(
              `inbox(${item.rawLocalNumber}): ${msgErr instanceof Error ? msgErr.message : 'fetch error'}`
            );
          }
          await new Promise((r) => setTimeout(r, 120));
        }
      }

      const now = new Date().toISOString();
      const finalStatus = partialErrors.length > 0 && numbersFetched > 0 ? 'partial' : 'success';
      const errorNote = partialErrors.length > 0 ? partialErrors.slice(0, 3).join('; ') : null;

      this.repo.updateProvider(prov.id, {
        status: partialErrors.length > 0 ? 'degraded' : 'operational',
        lastSyncAt: now,
        lastError: errorNote,
        statusReason:
          partialErrors.length > 0
            ? `Synced with partial warnings: ${errorNote}`
            : 'Public API synchronized normally.',
      });

      this.repo.completeSyncLog(log.id, {
        status: finalStatus,
        numbersFetched,
        messagesFetched,
        error: errorNote,
      });

      return {
        providerSlug: prov.slug,
        status: finalStatus,
        numbersFetched,
        messagesFetched,
        error: errorNote,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Synchronization failed';
      this.repo.updateProvider(prov.id, {
        status: 'unavailable',
        lastError: msg,
        statusReason: msg,
      });
      this.repo.completeSyncLog(log.id, {
        status: 'failed',
        numbersFetched,
        messagesFetched,
        error: msg,
      });
      return {
        providerSlug: prov.slug,
        status: 'failed',
        numbersFetched,
        messagesFetched,
        error: msg,
      };
    }
  }

  async refreshInboxMessages(phoneNumberId: string): Promise<number> {
    const details = this.repo.getNumberDetails(phoneNumberId);
    if (!details || details.isDemo || !details.provider.enabled) {
      return 0;
    }

    const lastRefreshed = this.numberRefreshCache.get(phoneNumberId) ?? 0;
    if (Date.now() - lastRefreshed < 5000) {
      return 0;
    }

    const inFlight = this.numberRefreshInFlight.get(phoneNumberId);
    if (inFlight) {
      return inFlight;
    }

    const adapter = this.registry.get(details.provider.slug);
    if (!adapter || !adapter.authorized) {
      return 0;
    }

    const task = (async () => {
      try {
        const msgs = await adapter.getMessages(details.rawLocalNumber, details.country.callingCode);
        const inserted = this.repo.upsertMessages(
          phoneNumberId,
          msgs.map((m) => ({ ...m, isDemo: false }))
        );
        this.numberRefreshCache.set(phoneNumberId, Date.now());
        this.repo.updateProvider(details.provider.id, {
          status: 'operational',
          lastSyncAt: new Date().toISOString(),
          lastError: null,
        });
        return inserted;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Inbox refresh failed';
        this.repo.updateProvider(details.provider.id, {
          status: 'degraded',
          lastError: msg,
        });
        return 0;
      } finally {
        this.numberRefreshInFlight.delete(phoneNumberId);
      }
    })();

    this.numberRefreshInFlight.set(phoneNumberId, task);
    return task;
  }

  async checkAllProviderHealth(): Promise<void> {
    const providers = this.repo.listProviders();
    for (const prov of providers) {
      if (prov.isDemo) continue;
      const adapter = this.registry.get(prov.slug);
      if (!adapter) continue;
      try {
        const health = await adapter.getStatus();
        this.repo.updateProvider(prov.id, {
          status: prov.enabled ? health.status : 'disabled',
          statusReason: health.reason,
          lastError: health.available ? null : health.reason,
        });
      } catch (err) {
        this.repo.updateProvider(prov.id, {
          status: 'unavailable',
          lastError: err instanceof Error ? err.message : 'Health check error',
        });
      }
    }
  }

  runRetentionCleanup(): number {
    const { retentionDays } = this.repo.getSettings();
    return this.repo.cleanupExpiredMessages(retentionDays);
  }
}

export const syncService = new SyncService();
