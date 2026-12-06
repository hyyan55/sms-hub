import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Flag,
  Inbox,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DemoBanner } from '../components/DemoBanner';
import { StatusLabel } from '../components/StatusLabel';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { api } from '../services/api';
import { formatRelativeTime, formatUtcTimestamp } from '../utils/format';

export function NumberInboxPage() {
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: config } = useQuery({
    queryKey: ['public-config'],
    queryFn: api.getPublicConfig,
    staleTime: 60_000,
  });

  const defaultPollSec = config?.messageRefreshIntervalSec ?? 10;
  const [pollSeconds, setPollSeconds] = useState<number>(defaultPollSec);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [reportMsgId, setReportMsgId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportNotice, setReportNotice] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['number-detail', id],
    queryFn: () => api.getNumberDetail(id),
    enabled: Boolean(id),
  });

  const messagesQuery = useQuery({
    queryKey: ['number-messages', id],
    queryFn: () => api.getNumberMessages(id, 1, true),
    enabled: Boolean(id),
    refetchInterval: pollSeconds > 0 ? pollSeconds * 1000 : false,
  });

  const num = detailQuery.data?.number;

  useDocumentMeta(
    num ? `${num.number} (${num.country.name}) - SMS HUB Inbox` : 'Public SMS Inbox - SMS HUB',
    num
      ? `View public incoming SMS messages and verification codes for ${num.number} (${num.country.name}) via ${num.provider.name}.`
      : 'View public incoming SMS messages on SMS HUB.'
  );

  const removalMutation = useMutation({
    mutationFn: ({ messageId, reason }: { messageId: string; reason: string }) =>
      api.submitRemovalRequest(messageId, reason),
    onSuccess: (res) => {
      setReportNotice(res.message);
      setReportMsgId(null);
      setReportReason('');
    },
  });

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored if clipboard is unavailable
    }
  };

  const handleReportSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reportMsgId || reportReason.trim().length < 5) return;
    removalMutation.mutate({ messageId: reportMsgId, reason: reportReason.trim() });
  };

  if (detailQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-4">
        <div className="h-32 rounded-xl bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] animate-pulse" />
        <div className="h-64 rounded-xl bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] animate-pulse" />
      </div>
    );
  }

  if (detailQuery.isError || !num) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Inbox Unavailable</h1>
        <p className="text-sm text-slate-600 dark:text-[#A8B5C7]">
          {detailQuery.error instanceof Error ? detailQuery.error.message : 'The requested public phone number could not be found.'}
        </p>
        <Link
          to="/numbers"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2878E8] text-white text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Numbers</span>
        </Link>
      </div>
    );
  }

  const messages = messagesQuery.data?.items ?? [];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/numbers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-[#A8B5C7] hover:text-[#2878E8]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>All Public Numbers</span>
        </Link>
        <StatusLabel status={num.status} />
      </div>

      {num.isDemo && <DemoBanner visible={true} />}

      {/* Number Header Card */}
      <section className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">
              <span>{num.country.flag}</span> <span>{num.country.name}</span>
              <span aria-hidden="true"> · </span>
              <span>Provider: {num.provider.name}</span>
              {num.isDemo && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono font-semibold text-[#D5B45C]">DEMO</span>
                </>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                {num.number}
              </h1>
              <button
                type="button"
                onClick={() => copyText('phone-number', num.number.replace(/\s+/g, ''))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#26364D] hover:border-[#2878E8] text-xs font-semibold text-slate-700 dark:text-white cursor-pointer"
              >
                {copiedKey === 'phone-number' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Number</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs text-slate-500 dark:text-[#A8B5C7] flex items-center gap-2">
              <span>Auto-refresh</span>
              <select
                value={pollSeconds}
                onChange={(e) => setPollSeconds(Number(e.target.value))}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-xs text-slate-900 dark:text-white"
              >
                <option value={10}>10s</option>
                <option value={20}>20s</option>
                <option value={30}>30s</option>
                <option value={0}>Off</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => queryClient.invalidateQueries({ queryKey: ['number-messages', id] })}
              disabled={messagesQuery.isFetching}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2878E8] hover:bg-[#1E63C6] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${messagesQuery.isFetching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{messagesQuery.isFetching ? 'Refreshing...' : 'Refresh Inbox'}</span>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-[#26364D] flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-[#A8B5C7]">
          <span className="tabular-nums">
            Last synchronization: {formatRelativeTime(messagesQuery.data?.lastSyncAt ?? num.lastSeenAt)} (
            {formatUtcTimestamp(messagesQuery.data?.lastSyncAt ?? num.lastSeenAt)})
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-[#D5B45C]">
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Public inbox — all messages here are visible to everyone.</span>
          </span>
        </div>
      </section>

      {reportNotice && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 rounded-xl px-4 py-3 text-sm flex items-center justify-between">
          <span>{reportNotice}</span>
          <button type="button" onClick={() => setReportNotice(null)} className="text-xs underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Incoming Messages */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Incoming Messages ({messagesQuery.data?.pagination.total ?? messages.length})
          </h2>
        </div>

        {messagesQuery.isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-28 rounded-xl bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] animate-pulse"
              />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-10 text-center space-y-2">
            <Inbox className="w-9 h-9 text-slate-400 dark:text-[#A8B5C7] mx-auto" aria-hidden="true" />
            <p className="text-base font-semibold text-slate-900 dark:text-white">No public messages yet</p>
            <p className="text-sm text-slate-500 dark:text-[#A8B5C7]">
              This inbox will refresh automatically{pollSeconds > 0 ? ` every ${pollSeconds} seconds` : ''}.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((m) => (
              <article
                key={m.id}
                className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#A8B5C7]">
                    <span className="font-semibold text-sm text-slate-900 dark:text-white">{m.sender}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{formatRelativeTime(m.receivedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Source: {m.sourceName}</span>
                    {m.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-[#D5B45C]">DEMO</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {m.verificationCode && (
                      <button
                        type="button"
                        onClick={() => copyText(`code-${m.id}`, m.verificationCode!)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2878E8]/15 text-[#2878E8] hover:bg-[#2878E8] hover:text-white font-mono text-xs font-bold transition-colors cursor-pointer"
                      >
                        {copiedKey === `code-${m.id}` ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copied {m.verificationCode}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Code: {m.verificationCode}</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => copyText(`msg-${m.id}`, m.content)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26364D] hover:border-[#2878E8] text-xs text-slate-600 dark:text-[#A8B5C7] cursor-pointer"
                    >
                      {copiedKey === `msg-${m.id}` ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy SMS</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setReportMsgId(reportMsgId === m.id ? null : m.id);
                        setReportReason('');
                      }}
                      title="Request message removal"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#26364D] hover:border-[#D5B45C] text-xs text-slate-500 dark:text-[#A8B5C7] cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap break-words">
                  {m.content}
                </p>

                {reportMsgId === m.id && (
                  <form
                    onSubmit={handleReportSubmit}
                    className="pt-3 border-t border-slate-100 dark:border-[#26364D] flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="text"
                      required
                      minLength={5}
                      maxLength={500}
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="Reason for removal (e.g., contains personal info or abuse)..."
                      className="flex-1 h-9 px-3 text-xs rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={removalMutation.isPending}
                      className="px-3.5 h-9 rounded-lg bg-[#D5B45C] text-[#0B1220] text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {removalMutation.isPending ? 'Submitting...' : 'Submit Removal Request'}
                    </button>
                  </form>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
