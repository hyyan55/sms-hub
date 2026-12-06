import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, Globe2, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { api } from '../services/api';
import { formatRelativeTime } from '../utils/format';

export function CountriesPage() {
  useDocumentMeta(
    'Countries - SMS HUB Public SMS Inboxes',
    'Browse countries with active public SMS numbers returned by authorized SMS providers.'
  );

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['countries'],
    queryFn: api.getCountries,
    staleTime: 30_000,
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <header className="border-b border-slate-200 dark:border-[#26364D] pb-6 space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Available Countries</h1>
        <p className="text-sm text-slate-600 dark:text-[#A8B5C7] max-w-2xl">
          Only countries currently returned by active, authorized providers in our database are listed below.
        </p>
      </header>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-40 rounded-xl bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="bg-white dark:bg-[#172438] border border-red-500/40 rounded-xl p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            {error instanceof Error ? error.message : 'Could not load country data.'}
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
      ) : !data || data.countries.length === 0 ? (
        <div className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-10 text-center space-y-2">
          <Globe2 className="w-9 h-9 text-slate-400 dark:text-[#A8B5C7] mx-auto" aria-hidden="true" />
          <p className="text-base font-semibold text-slate-900 dark:text-white">No countries currently available</p>
          <p className="text-sm text-slate-500 dark:text-[#A8B5C7]">
            Enabled providers have not returned active numbers yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.countries.map((c) => (
            <Link
              key={c.id}
              to={`/numbers?country=${encodeURIComponent(c.isoCode)}`}
              className="group bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] hover:border-[#2878E8] rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-3xl leading-none" role="img" aria-label={c.name}>
                    {c.flag}
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {c.name}
                      {c.hasDemoNumbers && (
                        <span className="ml-2 font-mono text-xs font-semibold text-[#D5B45C]">DEMO</span>
                      )}
                    </h2>
                    <p className="font-mono text-xs text-slate-500 dark:text-[#A8B5C7] mt-0.5">
                      {c.callingCode} · {c.isoCode}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-lg font-bold text-[#2878E8] tabular-nums">
                  {c.availableNumbers}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-[#26364D] space-y-1.5 text-xs text-slate-600 dark:text-[#A8B5C7]">
                <div className="flex items-center justify-between gap-2">
                  <span>Providers</span>
                  <span className="font-medium text-slate-900 dark:text-white truncate max-w-[180px]">
                    {c.providers.join(', ')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Last sync</span>
                  <span className="font-mono">{formatRelativeTime(c.lastSyncAt)}</span>
                </div>
                <div className="pt-2 flex items-center justify-end text-[#2878E8] font-semibold gap-1">
                  <span>View {c.availableNumbers} {c.availableNumbers === 1 ? 'number' : 'numbers'}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
