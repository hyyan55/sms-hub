import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function TermsPage() {
  useDocumentMeta(
    'Terms of Service - SMS HUB',
    'Acceptable use policy and prohibited activities for using SMS HUB public SMS inboxes.'
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <header className="border-b border-slate-200 dark:border-[#26364D] pb-6 space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Terms of Service</h1>
        <p className="text-sm text-slate-600 dark:text-[#A8B5C7]">
          Acceptable-use rules governing access to SMS HUB public phone numbers and verification feeds.
        </p>
      </header>

      <div className="space-y-8 text-sm text-slate-700 dark:text-[#A8B5C7] leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">1. Authorized Educational &amp; Testing Use</h2>
          <p>
            SMS HUB is provided solely for lawful software testing, carrier compatibility verification, and inspection of
            publicly available SMS streams. By accessing this site, you agree to comply with all applicable local,
            national, and international telecommunications and cybersecurity laws.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">2. Strictly Prohibited Activities</h2>
          <p>You are explicitly prohibited from using SMS HUB for any of the following actions:</p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Account takeover:</strong> Attempting to hijack, reset, or gain control of accounts belonging to
              another person or organization.
            </li>
            <li>
              <strong>Unauthorized access:</strong> Accessing systems, APIs, administrative routes, or user accounts
              without explicit authorization.
            </li>
            <li>
              <strong>Fraud:</strong> Creating deceptive accounts, financial abuse, identity misrepresentation, or
              promotional/referral manipulation.
            </li>
            <li>
              <strong>Credential theft:</strong> Intercepting, harvesting, or exploiting OTP tokens or verification links
              intended for third parties.
            </li>
            <li>
              <strong>Misuse of verification messages:</strong> Republishing private sensitive codes or exploiting public
              SMS traffic for harassment or spam.
            </li>
            <li>
              <strong>Circumventing third-party service restrictions:</strong> Bypassing rate limits, verification
              controls, or geographic/policy safeguards of external platforms.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">3. No Warranty or Availability Guarantee</h2>
          <p>
            Public numbers and message streams depend on third-party public providers and are provided on an &ldquo;as
            is&rdquo; and &ldquo;as available&rdquo; basis without delivery guarantees.
          </p>
        </section>
      </div>
    </div>
  );
}
