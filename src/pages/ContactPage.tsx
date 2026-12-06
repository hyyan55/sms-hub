import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function ContactPage() {
  useDocumentMeta(
    'Contact & Removal Requests - SMS HUB',
    'How to report abuse, request message removal, or contact SMS HUB administrators.'
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <header className="border-b border-slate-200 dark:border-[#26364D] pb-6 space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Contact &amp; Removals</h1>
        <p className="text-sm text-slate-600 dark:text-[#A8B5C7]">
          Procedure for requesting immediate deletion of a public SMS message or reporting provider abuse.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-slate-700 dark:text-[#A8B5C7]">
        <section className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Immediate Message Removal</h2>
          <p className="leading-relaxed">
            Every SMS card inside a public inbox includes a <strong>Remove</strong> button. Submitting a reason creates
            a tracked removal request directly in the SMS HUB moderation queue for administrator review and deletion.
          </p>
          <Link
            to="/numbers"
            className="inline-block text-xs font-semibold text-[#2878E8] hover:underline pt-1"
          >
            Browse numbers to locate a message
          </Link>
        </section>

        <section className="bg-white dark:bg-[#172438] border border-slate-200 dark:border-[#26364D] rounded-xl p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Provider &amp; Compliance Inquiries</h2>
          <p className="leading-relaxed">
            SMS HUB only connects to providers offering documented public endpoints without authentication. Operators who
            wish to adjust sync intervals or disable a source feed can contact the deployment administrator or review our{' '}
            <Link to="/privacy" className="text-[#2878E8] hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
          <p className="font-mono text-xs text-slate-500 dark:text-[#A8B5C7]">
            Moderation Desk: abuse@smshub.local
          </p>
        </section>
      </div>
    </div>
  );
}
