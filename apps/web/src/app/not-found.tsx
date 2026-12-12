import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-2 text-sm text-[var(--tix-muted)]">
        The requested route is not available in the current Tixcraft foundation.
      </p>
      <Link
        href="/"
        className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[var(--tix-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--tix-primary-hover)]"
      >
        Return to System Status
      </Link>
    </section>
  );
}
