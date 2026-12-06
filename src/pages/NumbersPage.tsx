import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, RefreshCw, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { StatusLabel } from '../components/StatusLabel';
import { useDebounce } from '../hooks/useDebounce';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { api } from '../services/api';
import { formatRelativeTime } from '../utils/format';

export function NumbersPage() {
  useDocumentMeta(
    'Public Phone Numbers - SMS HUB',
    'Search, filter, and browse publicly accessible phone numbers by country, provider, and latest SMS activity.'
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '');
  const debouncedSearch = useDebounce(searchInput, 250);

  const country = searchParams.get('country') ?? '';
  const provider = searchParams.get('provider') ?? '';
  const sort = searchParams.get('sort') ?? 'newest';
  const page = Math.max(1, Number(searchParams.get('page') || 1));

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (debouncedSearch.trim()) {
      next.set('search', debouncedSearch.trim());
    } else {
      next.delete('search');
    }
    if (debouncedSearch.trim() !== (searchParams.get('search') ?? '')) {
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }
  }, [debouncedSearch, searchParams, setSearchParams]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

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

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['numbers', { search: searchParams.get('search') ?? '', country, provider, sort, page }],
    queryFn: () =>
      api.getNumbers({
        search: searchParams.get('search') ?? undefined,
        country: country || undefined,
        provider: provider || undefined,
        sort,
        page,
      }),
    staleTime: 15_000,
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <header className="border-b border-slate-200 dark:border-[#26364D] pb-6 space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Public Numbers</h1>
        <p className="text-sm text-slate-600 dark:text-[#A8B5C7]">
          Numbers below are masked in the directory index. Select View Inbox to inspect the full public number and incoming messages.
        </p>
      </header>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search
            className="w-4 h-4 text-slate-400 dark:text-[#A8B5C7] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search masked number, country, or calling code..."
            aria-label="Search numbers"
            className="w-full h-11 pl-9 pr-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white focus:outline-none focus:border-[#2878E8]"
          />
        </div>

        <select
          value={country}
          onChange={(e) => updateParam('country', e.target.value)}
          aria-label="Filter by country"
          className="h-11 px-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white focus:outline-none focus:border-[#2878E8]"
        >
          <option value="">All Countries</option>
          {countriesData?.countries.map((c) => (
            <option key={c.id} value={c.isoCode}>
              {c.flag} {c.name} ({c.availableNumbers})
            </option>
          ))}
        </select>

        <select
          value={provider}
          onChange={(e) => updateParam('provider', e.target.value)}
          aria-label="Filter by provider"
          className="h-11 px-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white focus:outline-none focus:border-[#2878E8]"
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

        <select
          value={sort}
          onChange={(e) => updateParam('sort', e.target.value)}
          aria-label="Sort numbers"
          className="h-11 px-3 text-sm rounded-lg border border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-slate-900 dark:text-white focus:outline-none focus:border-[#2878E8]"
        >
          <option value="newest">Sort: Latest Sync</option>
          <option value="messages">Sort: Most Messages</option>
          <option value="updated">Sort: Recent SMS</option>
        </select>
      </div>

      {/* Content States */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-16 rounded-xl bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="bg-white dark:bg-[#172438] border border-red-500/40 rounded-xl p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            {error instanceof Error ? error.message : 'Unable to load public numbers.'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2878E8] text-white text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-10 text-center space-y-3">
          <Inbox className="w-9 h-9 text-slate-400 dark:text-[#A8B5C7] mx-auto" aria-hidden="true" />
          <p className="text-base font-semibold text-slate-900 dark:text-white">No matching numbers found</p>
          <p className="text-sm text-slate-500 dark:text-[#A8B5C7]">
            Try clearing your search query or selecting a different country or provider.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#26364D] text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878E8] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#26364D] bg-slate-50 dark:bg-[#111C2E] text-xs text-slate-500 dark:text-[#A8B5C7]">
                    <th className="py-3.5 px-4 font-semibold">Masked Phone Number</th>
                    <th className="py-3.5 px-4 font-semibold">Country</th>
                    <th className="py-3.5 px-4 font-semibold">Provider</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Messages</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Last Update</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#26364D]">
                  {data.items.map((n) => (
                    <tr key={n.id} className="hover:bg-slate-50 dark:hover:bg-[#111C2E]/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {n.maskedNumber}
                        {n.isDemo && (
                          <span className="ml-2 text-xs font-semibold text-[#D5B45C]">DEMO</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-[#A8B5C7] whitespace-nowrap">
                        {n.country.flag} {n.country.name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-[#A8B5C7] whitespace-nowrap">
                        {n.provider.name}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusLabel status={n.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                        {n.messageCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-500 dark:text-[#A8B5C7] whitespace-nowrap">
                        {formatRelativeTime(n.lastMessageAt ?? n.lastSeenAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <Link
                          to={`/number/${n.id}`}
                          className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#2878E8]/10 text-[#2878E8] hover:bg-[#2878E8] hover:text-white text-xs font-semibold transition-colors"
                        >
                          View Inbox
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-[#A8B5C7]">
            <p className="tabular-nums">
              Showing page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} total numbers)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.pagination.page <= 1}
                onClick={() => updateParam('page', String(data.pagination.page - 1))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#26364D] disabled:opacity-40 text-slate-700 dark:text-white hover:border-[#2878E8] cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={data.pagination.page >= data.pagination.totalPages}
                onClick={() => updateParam('page', String(data.pagination.page + 1))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#26364D] disabled:opacity-40 text-slate-700 dark:text-white hover:border-[#2878E8] cursor-pointer disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
