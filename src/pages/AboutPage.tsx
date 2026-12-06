import { useQuery } from '@tanstack/react-query';
import { StatusLabel } from '../components/StatusLabel';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { api } from '../services/api';
import { formatRelativeTime } from '../utils/format';

export function AboutPage() {
  useDocumentMeta(
    'About SMS HUB - Public SMS Inbox Architecture & Limitations',
    'Learn how SMS HUB aggregates public SMS test numbers from authorized public providers and its operational limitations.'
  );

  const { data } = useQuery({
    queryKey: ['providers'],
    queryFn: api.getProviders,
    staleTime: 30_000,
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <header className="border-b border-slate-200 dark:border-[#26364D] pb-6 space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">About SMS HUB</h1>
        <p className="text-sm text-slate-600 dark:text-[#A8B5C7]">
          How our public SMS aggregation engine works, authorized upstream sources, and platform limitations.
        </p>
      </header>

      <section className="space-y-3 text-sm text-slate-700 dark:text-[#A8B5C7] leading-relaxed">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">01. Platform Purpose</h2>
        <p>
          SMS HUB is a public SMS inbox directory built for software developers, QA engineers, and security researchers
          who need to test international SMS delivery, OTP formatting, and localization flows without exposing personal
          phone numbers.
        </p>
        <p>
          All numbers and messages displayed by SMS HUB are sourced strictly from authorized public endpoints or clearly
          labeled DEMO sandbox fixtures. Our backend synchronization engine normalizes country codes, masks directory
          listings, deduplicates incoming messages, and serves cached views to prevent excessive upstream load.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          02. Provider Integration &amp; Availability
        </h2>
        <div className="space-y-3">
          {data?.providers.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-slate-900 dark:text-white">{p.name}</h3>
                  <p className="font-mono text-xs text-slate-500 dark:text-[#A8B5C7]">{p.website}</p>
                </div>
                <StatusLabel status={p.enabled ? p.status : 'disabled'} />
              </div>
              {p.statusReason && (
                <p className="text-xs text-slate-600 dark:text-[#A8B5C7] leading-relaxed">{p.statusReason}</p>
              )}
              <p className="font-mono text-xs text-slate-500 dark:text-[#A8B5C7]">
                Last sync: {formatRelativeTime(p.lastSyncAt)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3 text-sm text-slate-700 dark:text-[#A8B5C7] leading-relaxed">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">03. Operational Limitations</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>Public virtual numbers are shared by all visitors and offer zero message confidentiality.</li>
          <li>Many commercial platforms block disposable or public virtual numbers from receiving OTP messages.</li>
          <li>Numbers are rotated or archived automatically whenever an upstream provider retires them.</li>
          <li>SMS delivery latency depends on upstream carrier routing and synchronization intervals.</li>
        </ul>
      </section>
    </div>
  );
}
