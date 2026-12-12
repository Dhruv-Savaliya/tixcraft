import Link from 'next/link';
import { HealthStatusCard } from '@/features/health/health-status-card';

export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Tixcraft Foundation</h1>
        <p className="max-w-2xl text-base text-[var(--tix-muted)]">
          Engineered for experiences. Client-driven Next.js SPA connected to the standalone NestJS
          REST API (React + Vite fallback documented).
        </p>
      </section>

      <HealthStatusCard />

      <section aria-label="Get started" className="flex flex-wrap gap-3">
        <Link
          href="/events"
          className="rounded-lg bg-[#6D28D9] px-4 py-2 text-sm font-medium text-white hover:bg-[#5B21B6]"
        >
          Browse events
        </Link>
        <Link
          href="/register"
          className="rounded-lg border border-[var(--tix-border)] px-4 py-2 text-sm font-medium"
        >
          Create an account
        </Link>
      </section>
    </div>
  );
}
