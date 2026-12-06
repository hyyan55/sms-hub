import fs from 'fs';
import path from 'path';
import type {
  AdminRecord,
  AppSettingRecord,
  AuditLogRecord,
  CountryRecord,
  MessageRecord,
  NumberStatus,
  PhoneNumberRecord,
  ProviderRecord,
  ProviderStatus,
  RemovalRequestRecord,
  RemovalStatus,
  SyncLogRecord,
  SystemSettingsMap,
} from '../types/models.ts';
import { createId, hashPassword } from '../utils/crypto.ts';
import { buildDemoFixtures, DEMO_PROVIDER_SEED } from './demo-data.ts';

interface PersistedState {
  countries: CountryRecord[];
  providers: ProviderRecord[];
  phoneNumbers: PhoneNumberRecord[];
  messages: MessageRecord[];
  admins: AdminRecord[];
  syncLogs: SyncLogRecord[];
  appSettings: AppSettingRecord[];
  removalRequests: RemovalRequestRecord[];
  auditLogs: AuditLogRecord[];
}

const DEFAULT_SETTINGS: SystemSettingsMap = {
  numberSyncIntervalSec: 300,
  messageRefreshIntervalSec: 10,
  healthCheckIntervalSec: 900,
  retentionDays: 14,
  paginationLimit: 24,
  publicVisibility: true,
  maintenanceMode: false,
  demoMode: process.env.DEMO_MODE !== 'false',
};

export interface RepositoryOptions {
  persistPath?: string | null;
}

export class DatabaseRepository {
  private state: PersistedState;
  private persistPath: string | null;

  constructor(options: RepositoryOptions = {}) {
    this.persistPath =
      options.persistPath === undefined
        ? path.resolve(process.cwd(), '.data', 'smshub-db.json')
        : options.persistPath;

    this.state = this.loadInitialState();
    this.seedDefaults();
  }

  private loadInitialState(): PersistedState {
    if (this.persistPath && fs.existsSync(this.persistPath)) {
      try {
        const raw = fs.readFileSync(this.persistPath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        return {
          countries: parsed.countries ?? [],
          providers: parsed.providers ?? [],
          phoneNumbers: parsed.phoneNumbers ?? [],
          messages: parsed.messages ?? [],
          admins: parsed.admins ?? [],
          syncLogs: parsed.syncLogs ?? [],
          appSettings: parsed.appSettings ?? [],
          removalRequests: parsed.removalRequests ?? [],
          auditLogs: parsed.auditLogs ?? [],
        };
      } catch (err) {
        console.warn('Could not parse persisted DB file, starting fresh:', err);
      }
    }
    return {
      countries: [],
      providers: [],
      phoneNumbers: [],
      messages: [],
      admins: [],
      syncLogs: [],
      appSettings: [],
      removalRequests: [],
      auditLogs: [],
    };
  }

  private persist(): void {
    if (!this.persistPath) return;
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmp = `${this.persistPath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmp, this.persistPath);
    } catch (err) {
      console.error('Failed to persist state:', err);
    }
  }

  private seedDefaults(): void {
    const now = new Date().toISOString();
    const onlineSimEnabled = process.env.ONLINESIM_ENABLED === 'true';

    const defaultProviders: Omit<ProviderRecord, 'createdAt' | 'updatedAt'>[] = [
      {
        id: 'prov_onlinesim',
        name: 'OnlineSim',
        slug: 'onlinesim',
        website: 'https://onlinesim.io',
        enabled: onlineSimEnabled,
        status: onlineSimEnabled ? 'operational' : 'disabled',
        statusReason: onlineSimEnabled
          ? 'Public unauthenticated GET /api/getFreeList endpoint active.'
          : 'Disabled by default in Demo Mode. Enable in Admin Providers to sync public unauthenticated feeds.',
        lastSyncAt: null,
        lastError: null,
        isDemo: false,
      },
      {
        id: 'prov_smsriver',
        name: 'SMSRiver',
        slug: 'smsriver',
        website: 'https://smsriver.com',
        enabled: false,
        status: 'unavailable',
        statusReason:
          'SMSRiver does not publish an official unauthenticated public API or requires credentials. Automatically disabled.',
        lastSyncAt: null,
        lastError: 'Official unauthenticated API unavailable',
        isDemo: false,
      },
      DEMO_PROVIDER_SEED,
    ];

    let changed = false;
    for (const p of defaultProviders) {
      if (!this.state.providers.some((existing) => existing.slug === p.slug)) {
        this.state.providers.push({
          ...p,
          createdAt: now,
          updatedAt: now,
        });
        changed = true;
      }
    }

    // Seed default settings if absent
    for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
      if (!this.state.appSettings.some((s) => s.key === key)) {
        this.state.appSettings.push({
          id: createId('set'),
          key,
          value: String(val),
          updatedAt: now,
        });
        changed = true;
      }
    }

    // Initialize optional env-configured admin if explicitly provided
    const envUser = process.env.ADMIN_USERNAME?.trim();
    const envHash = process.env.ADMIN_PASSWORD_HASH?.trim();
    if (envUser && envHash && !this.state.admins.some((a) => a.username === envUser)) {
      this.state.admins.push({
        id: createId('adm'),
        username: envUser,
        passwordHash: envHash,
        role: 'superadmin',
        createdAt: now,
      });
      changed = true;
    }

    if (this.getSettings().demoMode) {
      this.ensureDemoDataLoaded();
    } else if (changed) {
      this.persist();
    }
  }

  // --- Settings ---
  getSettings(): SystemSettingsMap {
    const map = new Map(this.state.appSettings.map((s) => [s.key, s.value]));
    const num = (key: string, fallback: number) => {
      const v = Number(map.get(key));
      return Number.isFinite(v) && v > 0 ? v : fallback;
    };
    const bool = (key: string, fallback: boolean) => {
      const v = map.get(key);
      if (v === undefined) return fallback;
      return v === 'true';
    };

    return {
      numberSyncIntervalSec: num('numberSyncIntervalSec', DEFAULT_SETTINGS.numberSyncIntervalSec),
      messageRefreshIntervalSec: num('messageRefreshIntervalSec', DEFAULT_SETTINGS.messageRefreshIntervalSec),
      healthCheckIntervalSec: num('healthCheckIntervalSec', DEFAULT_SETTINGS.healthCheckIntervalSec),
      retentionDays: num('retentionDays', DEFAULT_SETTINGS.retentionDays),
      paginationLimit: num('paginationLimit', DEFAULT_SETTINGS.paginationLimit),
      publicVisibility: bool('publicVisibility', DEFAULT_SETTINGS.publicVisibility),
      maintenanceMode: bool('maintenanceMode', DEFAULT_SETTINGS.maintenanceMode),
      demoMode: bool('demoMode', DEFAULT_SETTINGS.demoMode),
    };
  }

  updateSettings(partial: Partial<SystemSettingsMap>): SystemSettingsMap {
    const now = new Date().toISOString();
    for (const [key, val] of Object.entries(partial)) {
      if (val === undefined) continue;
      const existing = this.state.appSettings.find((s) => s.key === key);
      if (existing) {
        existing.value = String(val);
        existing.updatedAt = now;
      } else {
        this.state.appSettings.push({
          id: createId('set'),
          key,
          value: String(val),
          updatedAt: now,
        });
      }
    }
    this.persist();
    return this.getSettings();
  }

  // --- Demo seeding ---
  ensureDemoDataLoaded(): void {
    const fixtures = buildDemoFixtures();
    const demoProv = this.state.providers.find((p) => p.slug === 'demo');
    if (demoProv) {
      demoProv.enabled = true;
      demoProv.status = 'operational';
      demoProv.lastSyncAt = new Date().toISOString();
      demoProv.updatedAt = new Date().toISOString();
    }

    for (const c of fixtures.countries) {
      if (!this.state.countries.some((x) => x.isoCode === c.isoCode)) {
        this.state.countries.push(c);
      }
    }
    for (const n of fixtures.numbers) {
      if (!this.state.phoneNumbers.some((x) => x.providerId === n.providerId && x.number === n.number)) {
        this.state.phoneNumbers.push(n);
      }
    }
    for (const m of fixtures.messages) {
      if (!this.state.messages.some((x) => x.phoneNumberId === m.phoneNumberId && x.contentHash === m.contentHash)) {
        this.state.messages.push(m);
      }
    }
    this.persist();
  }

  // --- Countries ---
  upsertCountry(input: Omit<CountryRecord, 'id' | 'createdAt'>): CountryRecord {
    const existing = this.state.countries.find((c) => c.isoCode === input.isoCode);
    if (existing) {
      existing.name = input.name;
      existing.callingCode = input.callingCode;
      existing.flag = input.flag;
      return existing;
    }
    const created: CountryRecord = {
      ...input,
      id: createId('cty'),
      createdAt: new Date().toISOString(),
    };
    this.state.countries.push(created);
    this.persist();
    return created;
  }

  listCountries(includeDemo: boolean): Array<
    CountryRecord & {
      availableNumbers: number;
      providers: string[];
      lastSyncAt: string | null;
      hasDemoNumbers: boolean;
    }
  > {
    const enabledProviderIds = new Set(
      this.state.providers
        .filter((p) => p.enabled && (includeDemo || !p.isDemo))
        .map((p) => p.id)
    );
    const providerMap = new Map(this.state.providers.map((p) => [p.id, p]));

    const results: Array<
      CountryRecord & {
        availableNumbers: number;
        providers: string[];
        lastSyncAt: string | null;
        hasDemoNumbers: boolean;
      }
    > = [];

    for (const c of this.state.countries) {
      const nums = this.state.phoneNumbers.filter(
        (n) =>
          n.countryId === c.id &&
          n.status === 'active' &&
          enabledProviderIds.has(n.providerId) &&
          (includeDemo || !n.isDemo)
      );
      if (nums.length === 0) continue;

      const provNames = new Set<string>();
      let latestSync: string | null = null;
      let hasDemo = false;

      for (const n of nums) {
        if (n.isDemo) hasDemo = true;
        const p = providerMap.get(n.providerId);
        if (p) {
          provNames.add(p.name);
          if (p.lastSyncAt && (!latestSync || p.lastSyncAt > latestSync)) {
            latestSync = p.lastSyncAt;
          }
        }
      }

      results.push({
        ...c,
        availableNumbers: nums.length,
        providers: Array.from(provNames),
        lastSyncAt: latestSync,
        hasDemoNumbers: hasDemo,
      });
    }

    return results.sort((a, b) => b.availableNumbers - a.availableNumbers || a.name.localeCompare(b.name));
  }

  // --- Providers ---
  listProviders(): ProviderRecord[] {
    return [...this.state.providers].sort((a, b) => a.name.localeCompare(b.name));
  }

  getProviderBySlug(slug: string): ProviderRecord | undefined {
    return this.state.providers.find((p) => p.slug === slug);
  }

  getProviderById(id: string): ProviderRecord | undefined {
    return this.state.providers.find((p) => p.id === id);
  }

  updateProvider(
    id: string,
    patch: Partial<Pick<ProviderRecord, 'enabled' | 'status' | 'statusReason' | 'lastSyncAt' | 'lastError'>>
  ): ProviderRecord | null {
    const prov = this.state.providers.find((p) => p.id === id);
    if (!prov) return null;
    Object.assign(prov, patch, { updatedAt: new Date().toISOString() });
    this.persist();
    return prov;
  }

  // --- Phone Numbers ---
  upsertPhoneNumber(input: {
    providerId: string;
    countryId: string;
    number: string;
    rawLocalNumber: string;
    maskedNumber: string;
    status: NumberStatus;
    isDemo: boolean;
    lastSeenAt?: string;
  }): { record: PhoneNumberRecord; created: boolean } {
    const now = new Date().toISOString();
    const existing = this.state.phoneNumbers.find(
      (n) => n.providerId === input.providerId && n.number === input.number
    );
    if (existing) {
      existing.countryId = input.countryId;
      existing.rawLocalNumber = input.rawLocalNumber;
      existing.maskedNumber = input.maskedNumber;
      existing.status = input.status;
      existing.lastSeenAt = input.lastSeenAt ?? now;
      existing.updatedAt = now;
      this.persist();
      return { record: existing, created: false };
    }
    const record: PhoneNumberRecord = {
      id: createId('num'),
      providerId: input.providerId,
      countryId: input.countryId,
      number: input.number,
      rawLocalNumber: input.rawLocalNumber,
      maskedNumber: input.maskedNumber,
      status: input.status,
      isDemo: input.isDemo,
      lastSeenAt: input.lastSeenAt ?? now,
      createdAt: now,
      updatedAt: now,
    };
    this.state.phoneNumbers.push(record);
    this.persist();
    return { record, created: true };
  }

  markMissingProviderNumbers(providerId: string, activeNumbers: Set<string>, countryId?: string): number {
    let archived = 0;
    const now = new Date().toISOString();
    for (const n of this.state.phoneNumbers) {
      if (n.providerId !== providerId) continue;
      if (countryId && n.countryId !== countryId) continue;
      if (n.status === 'active' && !activeNumbers.has(n.number)) {
        n.status = 'unavailable';
        n.updatedAt = now;
        archived += 1;
      }
    }
    if (archived > 0) this.persist();
    return archived;
  }

  queryNumbers(params: {
    search?: string;
    country?: string;
    provider?: string;
    status?: string;
    sort?: 'newest' | 'messages' | 'updated';
    page?: number;
    limit?: number;
    includeDemo: boolean;
    includeArchived?: boolean;
  }) {
    const countryMap = new Map(this.state.countries.map((c) => [c.id, c]));
    const providerMap = new Map(this.state.providers.map((p) => [p.id, p]));
    const messageCountMap = new Map<string, number>();
    const latestMessageMap = new Map<string, string>();

    for (const m of this.state.messages) {
      messageCountMap.set(m.phoneNumberId, (messageCountMap.get(m.phoneNumberId) ?? 0) + 1);
      const prev = latestMessageMap.get(m.phoneNumberId);
      if (!prev || m.receivedAt > prev) {
        latestMessageMap.set(m.phoneNumberId, m.receivedAt);
      }
    }

    const searchLower = params.search?.trim().toLowerCase() ?? '';
    const countryFilter = params.country?.trim().toUpperCase() ?? '';
    const providerFilter = params.provider?.trim().toLowerCase() ?? '';
    const statusFilter = params.status?.trim().toLowerCase() ?? '';

    const filtered = this.state.phoneNumbers.filter((n) => {
      const prov = providerMap.get(n.providerId);
      const cty = countryMap.get(n.countryId);
      if (!prov || !cty) return false;
      if (!params.includeArchived && !prov.enabled) return false;
      if (!params.includeDemo && (n.isDemo || prov.isDemo)) return false;

      if (statusFilter && statusFilter !== 'all') {
        if (n.status !== statusFilter) return false;
      } else if (!params.includeArchived && n.status !== 'active') {
        return false;
      }

      if (countryFilter && countryFilter !== 'ALL') {
        if (cty.isoCode.toUpperCase() !== countryFilter && cty.id !== params.country) {
          return false;
        }
      }

      if (providerFilter && providerFilter !== 'all') {
        if (prov.slug.toLowerCase() !== providerFilter && prov.id !== params.provider) {
          return false;
        }
      }

      if (searchLower) {
        const hay = `${n.number} ${n.maskedNumber} ${cty.name} ${cty.isoCode} ${cty.callingCode} ${prov.name}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }

      return true;
    });

    const enriched = filtered.map((n) => {
      const country = countryMap.get(n.countryId)!;
      const provider = providerMap.get(n.providerId)!;
      const messageCount = messageCountMap.get(n.id) ?? 0;
      const lastMessageAt = latestMessageMap.get(n.id) ?? null;
      return {
        id: n.id,
        number: n.number,
        maskedNumber: n.maskedNumber,
        status: n.status,
        isDemo: n.isDemo,
        lastSeenAt: n.lastSeenAt,
        updatedAt: n.updatedAt,
        createdAt: n.createdAt,
        messageCount,
        lastMessageAt,
        country: {
          id: country.id,
          name: country.name,
          isoCode: country.isoCode,
          callingCode: country.callingCode,
          flag: country.flag,
        },
        provider: {
          id: provider.id,
          name: provider.name,
          slug: provider.slug,
          status: provider.status,
        },
      };
    });

    const sortMode = params.sort ?? 'newest';
    enriched.sort((a, b) => {
      if (sortMode === 'messages') {
        return b.messageCount - a.messageCount || b.lastSeenAt.localeCompare(a.lastSeenAt);
      }
      if (sortMode === 'updated') {
        const aTime = a.lastMessageAt ?? a.updatedAt;
        const bTime = b.lastMessageAt ?? b.updatedAt;
        return bTime.localeCompare(aTime);
      }
      return b.lastSeenAt.localeCompare(a.lastSeenAt);
    });

    const limit = Math.min(Math.max(params.limit ?? 24, 1), 100);
    const total = enriched.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(Math.max(params.page ?? 1, 1), totalPages);
    const start = (page - 1) * limit;

    return {
      items: enriched.slice(start, start + limit),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  getNumberDetails(id: string) {
    const n = this.state.phoneNumbers.find((item) => item.id === id);
    if (!n) return null;
    const country = this.state.countries.find((c) => c.id === n.countryId);
    const provider = this.state.providers.find((p) => p.id === n.providerId);
    if (!country || !provider) return null;

    const messageCount = this.state.messages.filter((m) => m.phoneNumberId === n.id).length;

    return {
      ...n,
      messageCount,
      country,
      provider,
    };
  }

  updateNumberStatus(id: string, status: NumberStatus): PhoneNumberRecord | null {
    const n = this.state.phoneNumbers.find((item) => item.id === id);
    if (!n) return null;
    n.status = status;
    n.updatedAt = new Date().toISOString();
    this.persist();
    return n;
  }

  deletePhoneNumber(id: string): boolean {
    const idx = this.state.phoneNumbers.findIndex((n) => n.id === id);
    if (idx === -1) return false;
    this.state.phoneNumbers.splice(idx, 1);
    const deletedMsgIds = new Set(
      this.state.messages.filter((m) => m.phoneNumberId === id).map((m) => m.id)
    );
    this.state.messages = this.state.messages.filter((m) => m.phoneNumberId !== id);
    this.state.removalRequests = this.state.removalRequests.filter((r) => !deletedMsgIds.has(r.messageId));
    this.persist();
    return true;
  }

  // --- Messages ---
  upsertMessages(
    phoneNumberId: string,
    incoming: Array<Omit<MessageRecord, 'id' | 'createdAt' | 'phoneNumberId'>>
  ): number {
    let inserted = 0;
    const now = new Date().toISOString();
    const existingHashes = new Set(
      this.state.messages
        .filter((m) => m.phoneNumberId === phoneNumberId)
        .map((m) => m.contentHash)
    );
    const existingProviderIds = new Set(
      this.state.messages
        .filter((m) => m.phoneNumberId === phoneNumberId && m.providerMessageId)
        .map((m) => m.providerMessageId!)
    );

    for (const msg of incoming) {
      if (existingHashes.has(msg.contentHash)) continue;
      if (msg.providerMessageId && existingProviderIds.has(msg.providerMessageId)) continue;

      const record: MessageRecord = {
        ...msg,
        id: createId('msg'),
        phoneNumberId,
        createdAt: now,
      };
      this.state.messages.push(record);
      existingHashes.add(msg.contentHash);
      if (msg.providerMessageId) existingProviderIds.add(msg.providerMessageId);
      inserted += 1;
    }

    if (inserted > 0) {
      this.persist();
    }
    return inserted;
  }

  listMessagesForNumber(phoneNumberId: string, page = 1, limit = 30) {
    const all = this.state.messages
      .filter((m) => m.phoneNumberId === phoneNumberId)
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));

    const total = all.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(Math.max(page, 1), totalPages);
    const start = (safePage - 1) * limit;

    return {
      items: all.slice(start, start + limit),
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
      },
    };
  }

  listRecentMessages(limit = 50, includeDemo = false) {
    const numMap = new Map(this.state.phoneNumbers.map((n) => [n.id, n]));
    return this.state.messages
      .filter((m) => includeDemo || !m.isDemo)
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
      .slice(0, limit)
      .map((m) => ({
        ...m,
        maskedNumber: numMap.get(m.phoneNumberId)?.maskedNumber ?? 'Unknown',
      }));
  }

  deleteMessage(id: string): boolean {
    const idx = this.state.messages.findIndex((m) => m.id === id);
    if (idx === -1) return false;
    this.state.messages.splice(idx, 1);
    this.state.removalRequests = this.state.removalRequests.filter((r) => r.messageId !== id);
    this.persist();
    return true;
  }

  // --- Sync Logs ---
  createSyncLog(providerId: string): SyncLogRecord {
    const log: SyncLogRecord = {
      id: createId('sync'),
      providerId,
      status: 'partial',
      numbersFetched: 0,
      messagesFetched: 0,
      error: null,
      startedAt: new Date().toISOString(),
      completedAt: null,
    };
    this.state.syncLogs.unshift(log);
    if (this.state.syncLogs.length > 200) {
      this.state.syncLogs.length = 200;
    }
    this.persist();
    return log;
  }

  completeSyncLog(
    id: string,
    patch: Pick<SyncLogRecord, 'status' | 'numbersFetched' | 'messagesFetched' | 'error'>
  ): SyncLogRecord | null {
    const log = this.state.syncLogs.find((l) => l.id === id);
    if (!log) return null;
    Object.assign(log, patch, { completedAt: new Date().toISOString() });
    this.persist();
    return log;
  }

  listSyncLogs(limit = 40) {
    const providerMap = new Map(this.state.providers.map((p) => [p.id, p]));
    return this.state.syncLogs.slice(0, limit).map((l) => ({
      ...l,
      providerName: providerMap.get(l.providerId)?.name ?? 'Unknown',
      providerSlug: providerMap.get(l.providerId)?.slug ?? 'unknown',
    }));
  }

  // --- Removal Requests ---
  createRemovalRequest(messageId: string, reason: string): RemovalRequestRecord | null {
    const msg = this.state.messages.find((m) => m.id === messageId);
    if (!msg) return null;
    const req: RemovalRequestRecord = {
      id: createId('rem'),
      messageId,
      reason,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    this.state.removalRequests.unshift(req);
    this.persist();
    return req;
  }

  listRemovalRequests() {
    const msgMap = new Map(this.state.messages.map((m) => [m.id, m]));
    return this.state.removalRequests.map((r) => ({
      ...r,
      messagePreview: msgMap.get(r.messageId)?.content.slice(0, 120) ?? '(deleted)',
      sender: msgMap.get(r.messageId)?.sender ?? 'Unknown',
    }));
  }

  resolveRemovalRequest(id: string, status: RemovalStatus): RemovalRequestRecord | null {
    const req = this.state.removalRequests.find((r) => r.id === id);
    if (!req) return null;
    req.status = status;
    if (status === 'approved') {
      this.deleteMessage(req.messageId);
    } else {
      this.persist();
    }
    return req;
  }

  // --- Admin & Audit ---
  hasAnyAdmin(): boolean {
    return this.state.admins.length > 0;
  }

  findAdminByUsername(username: string): AdminRecord | undefined {
    return this.state.admins.find((a) => a.username === username);
  }

  createAdmin(username: string, rawPassword: string, role: 'superadmin' | 'moderator' = 'superadmin'): AdminRecord {
    if (this.state.admins.some((a) => a.username === username)) {
      throw new Error('Admin username already exists');
    }
    const admin: AdminRecord = {
      id: createId('adm'),
      username,
      passwordHash: hashPassword(rawPassword),
      role,
      createdAt: new Date().toISOString(),
    };
    this.state.admins.push(admin);
    this.persist();
    return admin;
  }

  recordAudit(adminUsername: string, action: string, targetType: string, targetId: string, details: string): void {
    this.state.auditLogs.unshift({
      id: createId('aud'),
      adminUsername,
      action,
      targetType,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    });
    if (this.state.auditLogs.length > 250) {
      this.state.auditLogs.length = 250;
    }
    this.persist();
  }

  listAuditLogs(limit = 40): AuditLogRecord[] {
    return this.state.auditLogs.slice(0, limit);
  }

  // --- Cleanup & Statistics ---
  cleanupExpiredMessages(retentionDays: number): number {
    const cutoff = Date.now() - retentionDays * 86_400_000;
    const before = this.state.messages.length;
    this.state.messages = this.state.messages.filter((m) => {
      if (m.isDemo) return true;
      const ts = new Date(m.receivedAt).getTime();
      return Number.isNaN(ts) || ts >= cutoff;
    });
    const removed = before - this.state.messages.length;
    if (removed > 0) this.persist();
    return removed;
  }

  getStatistics(includeDemo: boolean) {
    const activeProviders = this.state.providers.filter(
      (p) => p.enabled && (includeDemo || !p.isDemo)
    );
    const activeProvIds = new Set(activeProviders.map((p) => p.id));

    const visibleNumbers = this.state.phoneNumbers.filter(
      (n) => n.status === 'active' && activeProvIds.has(n.providerId) && (includeDemo || !n.isDemo)
    );
    const visibleNumberIds = new Set(visibleNumbers.map((n) => n.id));
    const visibleCountries = new Set(visibleNumbers.map((n) => n.countryId));

    const visibleMessages = this.state.messages.filter(
      (m) => visibleNumberIds.has(m.phoneNumberId) && (includeDemo || !m.isDemo)
    );

    const latestSync = this.state.providers.reduce<string | null>((acc, p) => {
      if (!p.lastSyncAt) return acc;
      return !acc || p.lastSyncAt > acc ? p.lastSyncAt : acc;
    }, null);

    const providerFailures = this.state.syncLogs.filter((l) => l.status === 'failed').length;

    return {
      totalNumbers: visibleNumbers.length,
      totalCountries: visibleCountries.size,
      activeProviders: activeProviders.length,
      totalProviders: this.state.providers.filter((p) => includeDemo || !p.isDemo).length,
      publishedMessages: visibleMessages.length,
      providerFailures,
      latestSyncAt: latestSync,
      pendingRemovalRequests: this.state.removalRequests.filter((r) => r.status === 'pending').length,
    };
  }
}

export const db = new DatabaseRepository();
