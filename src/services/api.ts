import type {
  AuditLogItem,
  CountrySummary,
  MessageItem,
  PaginationMeta,
  PhoneNumberSummary,
  ProviderSummary,
  PublicConfigResponse,
  RemovalRequestItem,
  StatisticsResponse,
  SyncLogItem,
  SystemSettings,
} from '../types/api';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getPublicConfig: () => requestJson<PublicConfigResponse>('/api/public/config'),
  getStatistics: () => requestJson<StatisticsResponse>('/api/statistics'),
  getCountries: () => requestJson<{ countries: CountrySummary[]; demoMode: boolean }>('/api/countries'),
  getProviders: () => requestJson<{ providers: ProviderSummary[] }>('/api/providers'),
  getSystemStatus: () =>
    requestJson<{
      status: string;
      maintenanceMode: boolean;
      demoMode: boolean;
      activeProviders: number;
      totalProviders: number;
      latestSyncAt: string | null;
      providers: ProviderSummary[];
    }>('/api/system/status'),

  getNumbers: (params: {
    search?: string;
    country?: string;
    provider?: string;
    status?: string;
    sort?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.country) qs.set('country', params.country);
    if (params.provider) qs.set('provider', params.provider);
    if (params.status) qs.set('status', params.status);
    if (params.sort) qs.set('sort', params.sort);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return requestJson<{
      items: PhoneNumberSummary[];
      pagination: PaginationMeta;
      demoMode: boolean;
    }>(`/api/numbers?${qs.toString()}`);
  },

  getNumberDetail: (id: string) =>
    requestJson<{ number: PhoneNumberSummary }>(`/api/numbers/${encodeURIComponent(id)}`),

  getNumberMessages: (id: string, page = 1, refresh = true) =>
    requestJson<{
      items: MessageItem[];
      pagination: PaginationMeta;
      lastSyncAt: string | null;
      isDemo: boolean;
    }>(`/api/numbers/${encodeURIComponent(id)}/messages?page=${page}&refresh=${refresh ? 'true' : 'false'}`),

  submitRemovalRequest: (messageId: string, reason: string) =>
    requestJson<{ message: string }>('/api/removal-requests', {
      method: 'POST',
      body: JSON.stringify({ messageId, reason }),
    }),

  // Admin API
  getAdminAuthStatus: () =>
    requestJson<{
      initialized: boolean;
      authenticated: boolean;
      demoAdminMode?: boolean;
      admin: { username: string; role: string } | null;
    }>('/api/admin/auth-status'),

  adminBootstrap: (username: string, password: string) =>
    requestJson<{ admin: { id: string; username: string; role: string } }>('/api/admin/bootstrap', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  adminLogin: (username: string, password: string) =>
    requestJson<{ admin: { id: string; username: string; role: string } }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  adminLogout: () =>
    requestJson<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }),

  getAdminDashboard: () =>
    requestJson<{
      stats: StatisticsResponse;
      liveStats: StatisticsResponse;
      settings: SystemSettings;
      providers: ProviderSummary[];
      recentLogs: SyncLogItem[];
      auditLogs: AuditLogItem[];
      pendingRemovals: RemovalRequestItem[];
    }>('/api/admin/dashboard'),

  adminPatchProvider: (id: string, body: { enabled?: boolean; checkHealth?: boolean }) =>
    requestJson<{ provider: ProviderSummary }>(`/api/admin/providers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  adminTriggerSync: (providerId?: string) =>
    requestJson<{ results: Array<{ providerSlug: string; status: string; numbersFetched: number; messagesFetched: number; error: string | null }> }>(
      '/api/admin/sync',
      {
        method: 'POST',
        body: JSON.stringify(providerId ? { providerId } : {}),
      }
    ),

  adminGetNumbers: (params: { search?: string; country?: string; provider?: string; status?: string; page?: number }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.country) qs.set('country', params.country);
    if (params.provider) qs.set('provider', params.provider);
    if (params.status) qs.set('status', params.status);
    if (params.page) qs.set('page', String(params.page));
    return requestJson<{ items: PhoneNumberSummary[]; pagination: PaginationMeta }>(`/api/admin/numbers?${qs.toString()}`);
  },

  adminPatchNumber: (id: string, status: 'active' | 'archived' | 'unavailable') =>
    requestJson<{ number: PhoneNumberSummary }>(`/api/admin/numbers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  adminDeleteNumber: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/numbers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  adminGetMessages: () => requestJson<{ messages: MessageItem[] }>('/api/admin/messages'),

  adminDeleteMessage: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  adminGetRemovalRequests: () =>
    requestJson<{ requests: RemovalRequestItem[] }>('/api/admin/removal-requests'),

  adminResolveRemovalRequest: (requestId: string, action: 'approve' | 'reject') =>
    requestJson<{ request: RemovalRequestItem }>('/api/admin/removal-requests', {
      method: 'POST',
      body: JSON.stringify({ requestId, action }),
    }),

  adminPatchSettings: (patch: Partial<SystemSettings>) =>
    requestJson<{ settings: SystemSettings }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  adminRunCleanup: () =>
    requestJson<{ deletedCount: number }>('/api/admin/cleanup', { method: 'POST' }),
};
