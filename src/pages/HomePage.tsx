import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Globe2, Inbox, Search, ShieldAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StatusLabel } from '../components/StatusLabel';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { api } from '../services/api';
import { formatRelativeTime } from '../utils/format';

export function HomePage() {
  useDocumentMeta(
    'SMS HUB - Receive Public SMS Online',
    'Browse publicly available SMS inboxes by country and view incoming messages from authorized public SMS providers.'
  );

  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState('');
  const [provider, setProvider] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const { data: stats } = useQuery({
    queryKey: ['statistics'],
    queryFn: api.getStatistics,
    staleTime: 20_000,
  });

  const { data: countriesData } = useQuery({
    queryKey: ['countries'],
    queryFn: api.getCountries,
    staleTime: 30_000,
  });

  const { data: providersData } = useQuery({
    queryKey: ['providers'],
    queryFn: api.getProviders,
    staleTime: 30_000,
  });

  const { data: activeNumbersData, isLoading: loadingActive } = useQuery({
    queryKey: ['home-active-numbers'],
    queryFn: () => api.getNumbers({ sort: 'newest', limit: 6 }),
    staleTime: 20_000,
  });

  const { data: recentUpdatedData, isLoading: loadingRecent } = useQuery({
    queryKey: ['home-recent-numbers'],
    queryFn: () => api.getNumbers({ sort: 'updated', limit: 6 }),
    staleTime: 20_000,
  });

  const handleFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (country) params.set('country', country);
    if (provider) params.set('provider', provider);
    navigate(`/numbers${params.toString() ? `?${params.toString()}` : ''}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16">
      {/* Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-wide text-[#2878E8] dark:text-[#D5B45C]">
              Public SMS Inbox Directory
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1] max-w-2xl [text-wrap:balance]">
              Receive SMS Online
            </h1>
            <p className="text-base text-slate-600 dark:text-[#A8B5C7] max-w-2xl leading-relaxed">
              Browse publicly accessible virtual phone numbers by country and read incoming verification messages from
              authorized public SMS providers in real time without creating an account.
            </p>
          </div>

          {/* Search + Country + Provider Filter Bar */}
          <form
            onSubmit={handleFilterSubmit}
            className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-4 sm:p-5 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-400 dark:text-[#A8B5C7] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search number or code..."
                  aria-label="Search phone number"
                  className="w-full h-11 pl-9 pr-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#A8B5C7]/60 focus:outline-none focus:border-[#2878E8]"
                />
              </div>

              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                aria-label="Select country"
                className="w-full h-11 px-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white focus:outline-none focus:border-[#2878E8]"
              >
                <option value="">All Countries</option>
                {countriesData?.countries.map((c) => (
                  <option key={c.id} value={c.isoCode}>
                    {c.flag} {c.name} ({c.callingCode})
                  </option>
                ))}
              </select>

              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                aria-label="Filter by provider"
                className="w-full h-11 px-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white focus:outline-none focus:border-[#2878E8]"
              >
                <option value="">All Providers</option>
                {providersData?.providers
                  .filter((p) => p.enabled)
                  .map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">
                Public numbers are shared globally and visible to all visitors.
              </p>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2878E8] hover:bg-[#1E63C6] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Find Public Numbers</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>

        {/* Visual Hero Frame */}
        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 dark:border-[#26364D] bg-[#111C2E] min-h-[260px] flex">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/hero_sms_network_1796560815382.jpg"
              alt="SMS HUB global public telecom routing overview"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#111C2E] to-[#172438]">
              <Globe2 className="w-12 h-12 text-[#2878E8] mb-3" aria-hidden="true" />
              <p className="font-display font-semibold text-white">Public SMS Routing Network</p>
              <p className="text-xs text-[#A8B5C7] mt-1">Authorized public inbox aggregation</p>
            </div>
          )}
        </div>
      </section>

      {/* Platform Statistics (Strictly Database-Backed) */}
      <section aria-label="Platform statistics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">Active Public Numbers</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {stats ? stats.totalNumbers.toLocaleString() : '—'}
          </p>
        </div>
        <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">Available Countries</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {stats ? stats.totalCountries.toLocaleString() : '—'}
          </p>
        </div>
        <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">Enabled Providers</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {stats ? `${stats.activeProviders} / ${stats.totalProviders}` : '—'}
          </p>
        </div>
        <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">Published Messages</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {stats ? stats.publishedMessages.toLocaleString() : '—'}
          </p>
        </div>
      </section>

      {/* Active Numbers Section */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4 border-b border-slate-200 dark:border-[#26364D] pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Active Numbers</h2>
            <p className="text-sm text-slate-600 dark:text-[#A8B5C7] mt-1">
              Recently synchronized public numbers ready to receive verification SMS.
            </p>
          </div>
          <Link
            to="/numbers"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2878E8] hover:underline whitespace-nowrap shrink-0"
          >
            <span>View all numbers</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loadingActive ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, idx) => (
              <div
                key={idx}
                className="h-36 rounded-xl bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] animate-pulse"
              />
            ))}
          </div>
        ) : activeNumbersData && activeNumbersData.items.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeNumbersData.items.map((item) => (
              <Link
                key={item.id}
                to={`/number/${item.id}`}
                className="group bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] hover:border-[#2878E8] rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-[#A8B5C7]">
                      <span>{item.country.flag}</span>{' '}
                      <span>{item.country.name}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.provider.name}</span>
                      {item.isDemo && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono font-semibold text-[#D5B45C]">DEMO</span>
                        </>
                      )}
                    </p>
                    <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white mt-1.5 tracking-tight">
                      {item.maskedNumber}
                    </p>
                  </div>
                  <StatusLabel status={item.status} />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#26364D] text-xs text-slate-500 dark:text-[#A8B5C7]">
                  <span className="tabular-nums">
                    {item.messageCount} {item.messageCount === 1 ? 'message' : 'messages'} · {formatRelativeTime(item.lastSeenAt)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#2878E8] group-hover:translate-x-0.5 transition-transform">
                    <span>Open Inbox</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-8 text-center">
            <Inbox className="w-8 h-8 text-slate-400 dark:text-[#A8B5C7] mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">No active public numbers available right now.</p>
            <p className="text-xs text-slate-500 dark:text-[#A8B5C7] mt-1">
              Providers may still be synchronizing or temporarily disabled in Admin Settings.
            </p>
          </div>
        )}
      </section>

      {/* Recently Updated Numbers */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4 border-b border-slate-200 dark:border-[#26364D] pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Recently Updated</h2>
            <p className="text-sm text-slate-600 dark:text-[#A8B5C7] mt-1">
              Inboxes ordered by the latest incoming public SMS activity.
            </p>
          </div>
          <Link
            to="/numbers?sort=updated"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2878E8] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Browse sorted feed</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loadingRecent ? (
          <div className="h-48 rounded-xl bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] animate-pulse" />
        ) : (
          <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#26364D] text-xs text-slate-500 dark:text-[#A8B5C7] bg-slate-50 dark:bg-[#111C2E]">
                    <th className="py-3 px-4 font-semibold">Masked Number</th>
                    <th className="py-3 px-4 font-semibold">Country</th>
                    <th className="py-3 px-4 font-semibold">Provider</th>
                    <th className="py-3 px-4 font-semibold text-right">Messages</th>
                    <th className="py-3 px-4 font-semibold text-right">Last Activity</th>
                    <th className="py-3 px-4 font-semibold text-right">Inbox</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#26364D]">
                  {recentUpdatedData?.items.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#111C2E]/60 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {item.maskedNumber}
                        {item.isDemo && (
                          <span className="ml-2 text-xs font-semibold text-[#D5B45C]">DEMO</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-[#A8B5C7] whitespace-nowrap">
                        {item.country.flag} {item.country.name}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-[#A8B5C7] whitespace-nowrap">
                        {item.provider.name}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                        {item.messageCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 dark:text-[#A8B5C7] whitespace-nowrap">
                        {formatRelativeTime(item.lastMessageAt ?? item.updatedAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <Link
                          to={`/number/${item.id}`}
                          className="text-xs font-semibold text-[#2878E8] hover:underline"
                        >
                          View Inbox
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {(!recentUpdatedData || recentUpdatedData.items.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-[#A8B5C7]">
                        No recently updated numbers recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* How It Works */}
      <section className="space-y-6">
        <div className="border-b border-slate-200 dark:border-[#26364D] pb-4">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">How SMS HUB Works</h2>
          <p className="text-sm text-slate-600 dark:text-[#A8B5C7] mt-1">
            Designed for QA testing, localization checks, and public verification workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-6 space-y-2">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              01. Choose a Public Number
            </h3>
            <p className="text-sm text-slate-600 dark:text-[#A8B5C7] leading-relaxed">
              Filter active public numbers by country or authorized provider. Open any inbox to view its full public
              number and sync status.
            </p>
          </div>
          <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-6 space-y-2">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              02. Receive Public SMS
            </h3>
            <p className="text-sm text-slate-600 dark:text-[#A8B5C7] leading-relaxed">
              Incoming messages from authorized public endpoints are normalized, deduplicated, and displayed in
              chronological order.
            </p>
          </div>
          <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-6 space-y-2">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              03. Auto-Refresh &amp; Copy Code
            </h3>
            <p className="text-sm text-slate-600 dark:text-[#A8B5C7] leading-relaxed">
              Inbox pages poll the backend every 10 seconds by default and highlight extracted verification codes for
              one-click copying.
            </p>
          </div>
        </div>
      </section>

      {/* Privacy Warning */}
      <section
        aria-label="Public inbox privacy warning"
        className="bg-white dark:bg-[#111C2E] border border-[#D5B45C]/40 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row items-start gap-5"
      >
        <ShieldAlert className="w-7 h-7 text-[#D5B45C] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Public Inbox Privacy Warning
          </h2>
          <p className="text-sm text-slate-600 dark:text-[#A8B5C7] leading-relaxed max-w-4xl">
            Every phone number listed on SMS HUB is a shared, publicly readable inbox. Any visitor can view every
            incoming SMS message received by these numbers. Never use public numbers for banking, personal social media,
            password resets, private recovery, or confidential accounts. Read our{' '}
            <Link to="/privacy" className="text-[#2878E8] hover:underline font-medium">
              Privacy Policy
            </Link>{' '}
            and{' '}
            <Link to="/terms" className="text-[#2878E8] hover:underline font-medium">
              Terms of Service
            </Link>{' '}
            before using this service.
          </p>
        </div>
      </section>
    </div>
  );
}
