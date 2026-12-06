import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  RefreshCw,
  Shield,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { StatusLabel } from '../../components/StatusLabel';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { api } from '../../services/api';
import type { SystemSettings } from '../../types/api';
import { formatRelativeTime } from '../../utils/format';

type AdminTab = 'overview' | 'providers' | 'numbers' | 'messages' | 'settings';

export function AdminPage() {
  useDocumentMeta('Administration - SMS HUB', 'SMS HUB administrative control panel.');
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [numSearch, setNumSearch] = useState('');
  const [numStatus, setNumStatus] = useState('all');

  const authQuery = useQuery({
    queryKey: ['admin-auth-status'],
    queryFn: api.getAdminAuthStatus,
  });

  const isAuthenticated = Boolean(authQuery.data?.authenticated);

  const dashboardQuery = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: api.getAdminDashboard,
    enabled: isAuthenticated,
  });

  const adminNumbersQuery = useQuery({
    queryKey: ['admin-numbers', numSearch, numStatus],
    queryFn: () => api.adminGetNumbers({ search: numSearch || undefined, status: numStatus }),
    enabled: isAuthenticated && tab === 'numbers',
  });

  const adminMessagesQuery = useQuery({
    queryKey: ['admin-messages'],
    queryFn: api.adminGetMessages,
    enabled: isAuthenticated && tab === 'messages',
  });

  const removalRequestsQuery = useQuery({
    queryKey: ['admin-removals'],
    queryFn: api.adminGetRemovalRequests,
    enabled: isAuthenticated && tab === 'messages',
  });

  const [settingsForm, setSettingsForm] = useState<SystemSettings | null>(null);

  useEffect(() => {
    if (dashboardQuery.data?.settings && !settingsForm) {
      setSettingsForm(dashboardQuery.data.settings);
    }
  }, [dashboardQuery.data?.settings, settingsForm]);

  const invalidateAdmin = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['admin-numbers'] });
    queryClient.invalidateQueries({ queryKey: ['admin-messages'] });
    queryClient.invalidateQueries({ queryKey: ['admin-removals'] });
    queryClient.invalidateQueries({ queryKey: ['public-config'] });
    queryClient.invalidateQueries({ queryKey: ['statistics'] });
    queryClient.invalidateQueries({ queryKey: ['countries'] });
    queryClient.invalidateQueries({ queryKey: ['numbers'] });
  };

  const bootstrapMutation = useMutation({
    mutationFn: () => api.adminBootstrap(username, password),
    onSuccess: () => {
      setAuthError(null);
      setPassword('');
      queryClient.invalidateQueries({ queryKey: ['admin-auth-status'] });
    },
    onError: (err) => setAuthError(err instanceof Error ? err.message : 'Setup failed'),
  });

  const loginMutation = useMutation({
    mutationFn: () => api.adminLogin(username, password),
    onSuccess: () => {
      setAuthError(null);
      setPassword('');
      queryClient.invalidateQueries({ queryKey: ['admin-auth-status'] });
    },
    onError: (err) => setAuthError(err instanceof Error ? err.message : 'Invalid credentials'),
  });

  const logoutMutation = useMutation({
    mutationFn: api.adminLogout,
    onSuccess: () => {
      setSettingsForm(null);
      queryClient.invalidateQueries({ queryKey: ['admin-auth-status'] });
    },
  });

  const syncMutation = useMutation({
    mutationFn: (providerId?: string) => api.adminTriggerSync(providerId),
    onSuccess: (res) => {
      const summary = res.results
        .map((r) => `${r.providerSlug}: ${r.status} (${r.numbersFetched} numbers, ${r.messagesFetched} messages)`)
        .join(' · ');
      setActionNotice(`Synchronization finished: ${summary}`);
      invalidateAdmin();
    },
    onError: (err) => setActionNotice(err instanceof Error ? err.message : 'Sync failed'),
  });

  const providerPatchMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { enabled?: boolean; checkHealth?: boolean } }) =>
      api.adminPatchProvider(id, body),
    onSuccess: () => {
      setActionNotice('Provider configuration updated.');
      invalidateAdmin();
    },
    onError: (err) => setActionNotice(err instanceof Error ? err.message : 'Update failed'),
  });

  const numberPatchMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'archived' | 'unavailable' }) =>
      api.adminPatchNumber(id, status),
    onSuccess: () => {
      setActionNotice('Number status updated.');
      invalidateAdmin();
    },
  });

  const numberDeleteMutation = useMutation({
    mutationFn: (id: string) => api.adminDeleteNumber(id),
    onSuccess: () => {
      setActionNotice('Number record removed.');
      invalidateAdmin();
    },
  });

  const messageDeleteMutation = useMutation({
    mutationFn: (id: string) => api.adminDeleteMessage(id),
    onSuccess: () => {
      setActionNotice('Message deleted.');
      invalidateAdmin();
    },
  });

  const removalResolveMutation = useMutation({
    mutationFn: ({ requestId, action }: { requestId: string; action: 'approve' | 'reject' }) =>
      api.adminResolveRemovalRequest(requestId, action),
    onSuccess: () => {
      setActionNotice('Removal request updated.');
      invalidateAdmin();
    },
  });

  const settingsPatchMutation = useMutation({
    mutationFn: (patch: Partial<SystemSettings>) => api.adminPatchSettings(patch),
    onSuccess: (res) => {
      setSettingsForm(res.settings);
      setActionNotice('System settings saved.');
      invalidateAdmin();
    },
    onError: (err) => setActionNotice(err instanceof Error ? err.message : 'Failed to save settings'),
  });

  const cleanupMutation = useMutation({
    mutationFn: api.adminRunCleanup,
    onSuccess: (res) => {
      setActionNotice(`Retention cleanup removed ${res.deletedCount} expired messages.`);
      invalidateAdmin();
    },
  });

  if (authQuery.isLoading) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="h-64 rounded-xl bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] animate-pulse" />
      </div>
    );
  }

  // First-Run Setup or Login Gate
  if (!isAuthenticated) {
    const initialized = authQuery.data?.initialized ?? true;

    const handleSubmit = (e: FormEvent) => {
      e.preventDefault();
      if (initialized) {
        loginMutation.mutate();
      } else {
        bootstrapMutation.mutate();
      }
    };

    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2878E8]">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              <span>{initialized ? 'Administrator Sign In' : 'First-Run Admin Initialization'}</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {initialized ? 'SMS HUB Admin Console' : 'Create Initial Administrator'}
            </h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B5C7] leading-relaxed">
              {initialized
                ? 'Sign in with your administrator account to manage providers, numbers, moderation, and system settings.'
                : 'No administrator account is configured yet. Claim this workspace by setting an initial username and strong password (minimum 10 characters). Once created, setup locks permanently.'}
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-[#A8B5C7]">Username</label>
              <input
                type="text"
                required
                minLength={3}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                placeholder="admin"
                className="w-full h-11 px-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-[#A8B5C7]">Password</label>
              <input
                type="password"
                required
                minLength={initialized ? 6 : 10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={initialized ? 'current-password' : 'new-password'}
                placeholder={initialized ? 'Enter password' : 'Minimum 10 characters'}
                className="w-full h-11 px-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending || bootstrapMutation.isPending}
              className="w-full h-11 rounded-lg bg-[#2878E8] hover:bg-[#1E63C6] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {initialized
                ? loginMutation.isPending
                  ? 'Signing In...'
                  : 'Sign In'
                : bootstrapMutation.isPending
                  ? 'Initializing...'
                  : 'Initialize Administrator'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const dash = dashboardQuery.data;
  const demoAdminMode = Boolean(authQuery.data?.demoAdminMode);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {demoAdminMode && (
        <div className="bg-[#D5B45C]/10 border border-[#D5B45C]/40 rounded-xl px-4 py-3 text-xs text-slate-800 dark:text-[#F8FAFC]">
          <span className="font-semibold text-[#8A6D1B] dark:text-[#D5B45C]">DEMO ADMIN SANDBOX:</span>{' '}
          Safe local administration panel active in Demo Mode with no credentials or secrets required.
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-[#26364D] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#2878E8]">
            <Shield className="w-4 h-4" aria-hidden="true" />
            <span>
              {demoAdminMode
                ? `Demo Sandbox Admin (${authQuery.data?.admin?.role})`
                : `Authenticated as ${authQuery.data?.admin?.username} (${authQuery.data?.admin?.role})`}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
            Admin Control Panel
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => syncMutation.mutate(undefined)}
            disabled={syncMutation.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2878E8] hover:bg-[#1E63C6] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncMutation.isPending ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{syncMutation.isPending ? 'Syncing...' : 'Sync Enabled Providers'}</span>
          </button>

          {!demoAdminMode && (
            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#26364D] text-xs font-medium text-slate-700 dark:text-[#A8B5C7] hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </header>

      {actionNotice && (
        <div className="bg-[#2878E8]/10 border border-[#2878E8]/30 text-slate-900 dark:text-white rounded-xl px-4 py-3 text-xs flex items-center justify-between gap-4">
          <span>{actionNotice}</span>
          <button type="button" onClick={() => setActionNotice(null)} className="underline cursor-pointer shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#111C2E] border border-slate-200 dark:border-[#26364D] rounded-xl w-fit">
        {(
          [
            ['overview', 'Overview'],
            ['providers', 'Providers'],
            ['numbers', 'Numbers'],
            ['messages', 'Messages & Removals'],
            ['settings', 'Settings'],
          ] as Array<[AdminTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              tab === id
                ? 'bg-white dark:bg-[#172438] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-[#A8B5C7] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && dash && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">Total Numbers</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {dash.stats.totalNumbers}
              </p>
            </div>
            <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">Countries</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {dash.stats.totalCountries}
              </p>
            </div>
            <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">Active Providers</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {dash.stats.activeProviders}
              </p>
            </div>
            <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">Published Messages</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {dash.stats.publishedMessages}
              </p>
            </div>
            <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">Provider Failures</p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                {dash.stats.providerFailures}
              </p>
            </div>
            <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">Latest Sync</p>
              <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white mt-2">
                {formatRelativeTime(dash.stats.latestSyncAt)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Sync Logs */}
            <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-[#26364D]">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Recent Sync Logs</h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-[#26364D]">
                {dash.recentLogs.map((log) => (
                  <div key={log.id} className="px-5 py-3 text-xs flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {log.providerName}{' '}
                        <span className="font-mono font-normal text-slate-500 dark:text-[#A8B5C7]">
                          · {log.numbersFetched} numbers · {log.messagesFetched} messages
                        </span>
                      </p>
                      {log.error && <p className="text-red-500 mt-0.5">{log.error}</p>}
                    </div>
                    <div className="text-right shrink-0">
                      <StatusLabel status={log.status} />
                      <p className="font-mono text-[11px] text-slate-500 dark:text-[#A8B5C7] mt-0.5">
                        {formatRelativeTime(log.startedAt)}
                      </p>
                    </div>
                  </div>
                ))}
                {dash.recentLogs.length === 0 && (
                  <p className="px-5 py-6 text-xs text-slate-500 dark:text-[#A8B5C7]">No synchronization logs recorded yet.</p>
                )}
              </div>
            </div>

            {/* Admin Audit Logs */}
            <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-[#26364D]">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Admin Audit Trail</h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-[#26364D]">
                {dash.auditLogs.map((a) => (
                  <div key={a.id} className="px-5 py-3 text-xs flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono font-semibold text-slate-900 dark:text-white">{a.action}</p>
                      <p className="text-slate-600 dark:text-[#A8B5C7] mt-0.5">{a.details}</p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-[#A8B5C7] shrink-0">
                      {a.adminUsername} · {formatRelativeTime(a.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: PROVIDERS */}
      {tab === 'providers' && dash && (
        <div className="space-y-4">
          {dash.providers.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{p.name}</h2>
                  <StatusLabel status={p.enabled ? p.status : 'disabled'} />
                  {p.isDemo && <span className="font-mono text-xs font-semibold text-[#D5B45C]">DEMO</span>}
                </div>
                <p className="font-mono text-xs text-slate-500 dark:text-[#A8B5C7]">
                  {p.website} · Last sync: {formatRelativeTime(p.lastSyncAt)}
                </p>
                {p.statusReason && (
                  <p className="text-xs text-slate-600 dark:text-[#A8B5C7] max-w-2xl">{p.statusReason}</p>
                )}
                {p.lastError && <p className="text-xs text-red-500">Error: {p.lastError}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => providerPatchMutation.mutate({ id: p.id, body: { enabled: !p.enabled } })}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    p.enabled
                      ? 'border-slate-200 dark:border-[#26364D] text-slate-700 dark:text-[#A8B5C7] hover:border-red-500'
                      : 'bg-[#2878E8] border-[#2878E8] text-white'
                  }`}
                >
                  {p.enabled ? 'Disable' : 'Enable'}
                </button>

                {!p.isDemo && (
                  <>
                    <button
                      type="button"
                      onClick={() => providerPatchMutation.mutate({ id: p.id, body: { checkHealth: true } })}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#26364D] hover:border-[#2878E8] text-xs font-semibold text-slate-700 dark:text-white cursor-pointer"
                    >
                      Check Health
                    </button>
                    <button
                      type="button"
                      disabled={!p.enabled || syncMutation.isPending}
                      onClick={() => syncMutation.mutate(p.id)}
                      className="px-3.5 py-2 rounded-lg bg-[#111C2E] border border-[#26364D] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Sync Now
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB: NUMBERS */}
      {tab === 'numbers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              value={numSearch}
              onChange={(e) => setNumSearch(e.target.value)}
              placeholder="Filter numbers..."
              className="h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-white dark:bg-[#172438] text-slate-900 dark:text-white"
            />
            <select
              value={numStatus}
              onChange={(e) => setNumStatus(e.target.value)}
              className="h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-white dark:bg-[#172438] text-slate-900 dark:text-white"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>

          <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-500 dark:text-[#A8B5C7]">
                    <th className="py-3 px-4 font-semibold">Number</th>
                    <th className="py-3 px-4 font-semibold">Country</th>
                    <th className="py-3 px-4 font-semibold">Provider</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Messages</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#26364D]">
                  {adminNumbersQuery.data?.items.map((n) => (
                    <tr key={n.id}>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-white">
                        {n.number} {n.isDemo && <span className="text-[#D5B45C]">DEMO</span>}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-[#A8B5C7]">
                        {n.country.flag} {n.country.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-[#A8B5C7]">{n.provider.name}</td>
                      <td className="py-3 px-4">
                        <StatusLabel status={n.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{n.messageCount}</td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        {n.status !== 'archived' ? (
                          <button
                            type="button"
                            onClick={() => numberPatchMutation.mutate({ id: n.id, status: 'archived' })}
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-[#26364D] hover:border-[#D5B45C] cursor-pointer"
                          >
                            Archive
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => numberPatchMutation.mutate({ id: n.id, status: 'active' })}
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-[#26364D] hover:border-[#2878E8] cursor-pointer"
                          >
                            Restore
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => numberDeleteMutation.mutate(n.id)}
                          className="px-2.5 py-1 rounded border border-red-500/40 text-red-500 hover:bg-red-500/10 cursor-pointer"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MESSAGES & REMOVALS */}
      {tab === 'messages' && (
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Removal Requests</h2>
            <button
              type="button"
              onClick={() => cleanupMutation.mutate()}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#26364D] hover:border-[#2878E8] text-xs font-semibold cursor-pointer"
            >
              Run Retention Cleanup Now
            </button>
          </div>

          <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl divide-y divide-slate-100 dark:divide-[#26364D]">
            {removalRequestsQuery.data?.requests.map((r) => (
              <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusLabel status={r.status} />
                    <span className="font-semibold text-slate-900 dark:text-white">{r.sender}</span>
                    <span className="text-slate-500 dark:text-[#A8B5C7]">· {formatRelativeTime(r.createdAt)}</span>
                  </div>
                  <p className="text-slate-700 dark:text-[#A8B5C7]">Reason: {r.reason}</p>
                  <p className="font-mono text-slate-500 dark:text-[#A8B5C7] truncate max-w-2xl">{r.messagePreview}</p>
                </div>
                {r.status === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => removalResolveMutation.mutate({ requestId: r.id, action: 'approve' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve &amp; Delete</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removalResolveMutation.mutate({ requestId: r.id, action: 'reject' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#26364D] text-slate-700 dark:text-[#A8B5C7] cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
            {(!removalRequestsQuery.data || removalRequestsQuery.data.requests.length === 0) && (
              <p className="p-6 text-xs text-slate-500 dark:text-[#A8B5C7]">No removal requests submitted.</p>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Latest Published Messages</h2>
            <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl divide-y divide-slate-100 dark:divide-[#26364D]">
              {adminMessagesQuery.data?.messages.map((m) => (
                <div key={m.id} className="p-4 flex items-start justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {m.sender}{' '}
                      <span className="font-mono font-normal text-slate-500 dark:text-[#A8B5C7]">
                        → {m.maskedNumber} · {formatRelativeTime(m.receivedAt)}
                      </span>
                    </p>
                    <p className="text-slate-700 dark:text-[#A8B5C7] break-words">{m.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => messageDeleteMutation.mutate(m.id)}
                    aria-label="Delete message"
                    className="p-2 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: SETTINGS */}
      {tab === 'settings' && settingsForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            settingsPatchMutation.mutate(settingsForm);
          }}
          className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-6 max-w-2xl space-y-5"
        >
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">System Settings</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1.5">
              <span className="block font-medium text-slate-700 dark:text-[#A8B5C7]">Number Sync Interval (seconds)</span>
              <input
                type="number"
                min={60}
                max={86400}
                value={settingsForm.numberSyncIntervalSec}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, numberSyncIntervalSec: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white font-mono"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block font-medium text-slate-700 dark:text-[#A8B5C7]">Inbox Poll Interval (seconds)</span>
              <input
                type="number"
                min={5}
                max={300}
                value={settingsForm.messageRefreshIntervalSec}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, messageRefreshIntervalSec: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white font-mono"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block font-medium text-slate-700 dark:text-[#A8B5C7]">Message Retention (days)</span>
              <input
                type="number"
                min={1}
                max={365}
                value={settingsForm.retentionDays}
                onChange={(e) => setSettingsForm({ ...settingsForm, retentionDays: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white font-mono"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block font-medium text-slate-700 dark:text-[#A8B5C7]">Pagination Limit</span>
              <input
                type="number"
                min={6}
                max={100}
                value={settingsForm.paginationLimit}
                onChange={(e) => setSettingsForm({ ...settingsForm, paginationLimit: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white font-mono"
              />
            </label>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-[#26364D] text-xs">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">Public Visibility</p>
                <p className="text-slate-500 dark:text-[#A8B5C7]">Expose countries and numbers on public pages</p>
              </div>
              <input
                type="checkbox"
                checked={settingsForm.publicVisibility}
                onChange={(e) => setSettingsForm({ ...settingsForm, publicVisibility: e.target.checked })}
                className="w-4 h-4 accent-[#2878E8]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">Maintenance Mode</p>
                <p className="text-slate-500 dark:text-[#A8B5C7]">Display maintenance notice banner across public pages</p>
              </div>
              <input
                type="checkbox"
                checked={settingsForm.maintenanceMode}
                onChange={(e) => setSettingsForm({ ...settingsForm, maintenanceMode: e.target.checked })}
                className="w-4 h-4 accent-[#2878E8]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">Demo Mode (Fictional Sample Fixtures)</p>
                <p className="text-slate-500 dark:text-[#A8B5C7]">Include clearly labeled DEMO sandbox numbers and messages</p>
              </div>
              <input
                type="checkbox"
                checked={settingsForm.demoMode}
                onChange={(e) => setSettingsForm({ ...settingsForm, demoMode: e.target.checked })}
                className="w-4 h-4 accent-[#2878E8]"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={settingsPatchMutation.isPending}
            className="px-5 py-2.5 rounded-lg bg-[#2878E8] hover:bg-[#1E63C6] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {settingsPatchMutation.isPending ? 'Saving...' : 'Save Settings'}
          </button>
        </form>
      )}
    </div>
  );
}
