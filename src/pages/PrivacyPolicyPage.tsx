import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function PrivacyPolicyPage() {
  useDocumentMeta(
    'Privacy Policy - SMS HUB',
    'Understand public SMS inbox visibility, data retention, security practices, third-party providers, and message removal requests on SMS HUB.'
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <header className="border-b border-slate-200 dark:border-[#26364D] pb-6 space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
        <p className="text-sm text-slate-600 dark:text-[#A8B5C7]">
          Effective transparency rules covering public inbox data, retention windows, and removal procedures.
        </p>
      </header>

      <div className="space-y-8 text-sm text-slate-700 dark:text-[#A8B5C7] leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">1. Public Inbox Limitations</h2>
          <p>
            All phone numbers and incoming SMS messages displayed on SMS HUB are completely public. Anyone visiting the
            platform can read messages sent to these numbers. Do not transmit personal identifiers, financial codes,
            medical information, or private credentials to any number listed on SMS HUB.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">2. Data Collection</h2>
          <p>
            Public visitors do not need an account to browse countries, numbers, or public inboxes. SMS HUB stores
            normalized public phone number metadata and publicly accessible SMS records retrieved from authorized
            upstream providers, along with standard transient HTTP security logs required for rate limiting and abuse
            prevention.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">3. Message Retention</h2>
          <p>
            Public SMS messages are retained temporarily for operational display and automatically purged by our daily
            retention cleanup scheduler according to the configured retention window (14 days by default).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">4. Security Controls</h2>
          <p>
            Administrative access is protected with scrypt password hashing, HTTP-only session cookies, CSRF origin
            checks, input validation, and rate limiting. Public API endpoints never expose private credentials, internal
            tokens, or unauthorized private accounts.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">5. Third-Party Providers</h2>
          <p>
            SMS HUB retrieves public inbox feeds strictly from upstream providers whose public APIs permit unauthenticated
            access and redistribution. Providers requiring private credentials or lacking public API documentation are
            disabled.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">6. Removal Requests</h2>
          <p>
            If a public message inadvertently contains sensitive personal data or violates applicable law, visitors can
            flag the message directly inside any inbox view using the <strong>Remove</strong> button or review our{' '}
            <Link to="/contact" className="text-[#2878E8] hover:underline font-medium">
              Contact &amp; Removal Instructions
            </Link>
            . Approved removal requests permanently delete the message from the SMS HUB database.
          </p>
        </section>
      </div>
    </div>
  );
}
