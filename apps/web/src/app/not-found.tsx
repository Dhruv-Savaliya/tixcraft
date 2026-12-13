import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-6 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-2 text-sm text-[var(--tix-muted)]">
        That page does not exist. Check the address, or head back to the home page.
      </p>
      <Link
        href="/"
        className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[var(--tix-primary)] px-4 py-2 text-sm font-semibold text-[var(--tix-on-primary)] hover:bg-[var(--tix-primary-hover)]"
      >
        Back to home
      </Link>
    </section>
  );
}
