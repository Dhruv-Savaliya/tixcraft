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

      <section
        aria-label="Implementation status"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        <article className="rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-5">
          <h2 className="text-sm font-semibold">Phase 1 — Foundation</h2>
          <p className="mt-1 text-sm text-[var(--tix-muted)]">
            Workspace, NestJS API, Prisma schema, Next.js SPA shell, and live health checks.
          </p>
        </article>
        <article className="rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-5">
          <h2 className="text-sm font-semibold">Next TDD Slice — Auth</h2>
          <p className="mt-1 text-sm text-[var(--tix-muted)]">
            Registration, login, JWT verification, and customer/admin authorization (Phase 3).
          </p>
        </article>
        <article className="rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-5 sm:col-span-2 lg:col-span-1">
          <h2 className="text-sm font-semibold">Core Flows Pending</h2>
          <p className="mt-1 text-sm text-[var(--tix-muted)]">
            Events CRUD/search, atomic booking, and owner-only cancellation will follow via TDD.
          </p>
        </article>
      </section>
    </div>
  );
}
