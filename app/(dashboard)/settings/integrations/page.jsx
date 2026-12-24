import Link from 'next/link';

export default function IntegrationsSettingsPage() {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold text-ink">Integrations</h1>
      <div className="mt-5 rounded-xl border border-line bg-surface p-5">
        <p className="font-medium text-ink">No external integrations are connected</p>
        <p className="mt-2 text-sm leading-6 text-ink-muted">
          Calendar and learning tools are not connected to this account. Your AI FocusRoom data remains in this workspace.
        </p>
        <Link className="mt-4 inline-flex rounded-lg border border-line px-3 py-2 text-sm text-ink hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent" href="/settings">
          Back to settings
        </Link>
      </div>
    </section>
  );
}
