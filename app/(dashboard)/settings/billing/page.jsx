import Link from 'next/link';

export default function BillingSettingsPage() {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold text-ink">Billing</h1>
      <div className="mt-5 rounded-xl border border-line bg-surface p-5">
        <p className="font-medium text-ink">Billing management is unavailable</p>
        <p className="mt-2 text-sm leading-6 text-ink-muted">
          AI FocusRoom does not currently offer billing controls. No payment method or subscription can be changed here.
        </p>
        <Link className="mt-4 inline-flex rounded-lg border border-line px-3 py-2 text-sm text-ink hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent" href="/settings">
          Back to settings
        </Link>
      </div>
    </section>
  );
}
