import { Ticket } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-[var(--tix-bg)] text-[var(--tix-text)]">
      <header className="border-b border-[var(--tix-border)] bg-[var(--tix-surface)]">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3 rounded-lg">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6D28D9] text-white">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-lg font-bold tracking-tight">Tixcraft</span>
              <span className="block text-xs text-[var(--tix-muted)]">
                Engineered for experiences.
              </span>
            </span>
          </Link>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-2 text-sm">
            <Link
              href="/"
              className="rounded-lg px-3 py-1.5 font-medium text-[var(--tix-text)] hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              System Status
            </Link>
            <span
              aria-disabled="true"
              className="rounded-lg px-3 py-1.5 text-[var(--tix-muted)] opacity-70"
            >
              Events (Phase 7)
            </span>
            <span
              aria-disabled="true"
              className="rounded-lg px-3 py-1.5 text-[var(--tix-muted)] opacity-70"
            >
              My Bookings (Phase 7)
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
