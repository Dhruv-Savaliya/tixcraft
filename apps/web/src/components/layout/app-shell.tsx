import { Ticket } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { MainNav } from './main-nav';
import { ServerWakingNotice } from './server-waking-notice';
import { SiteFooter } from './site-footer';
import { ThemeSelector } from './theme-selector';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--tix-bg)] text-[var(--tix-text)]">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--tix-surface)] focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-[var(--tix-border)] bg-[var(--tix-surface)]/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg"
            aria-label="Tixcraft home"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--tix-primary)] text-[var(--tix-on-primary)]">
              <Ticket className="h-5 w-5 -rotate-12" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span
                className="block text-lg font-semibold tracking-tight"
                style={{ fontFamily: 'var(--tix-font-display)' }}
              >
                Tixcraft
              </span>
              <span className="block text-xs text-[var(--tix-muted)]">
                Engineered for experiences.
              </span>
            </span>
          </Link>

          <div className="order-2 w-full md:order-none md:ml-auto md:w-auto">
            <MainNav />
          </div>
          <div className="order-1 ml-auto md:order-none md:ml-0">
            <ThemeSelector />
          </div>
        </div>
      </header>

      <ServerWakingNotice />

      <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>

      <SiteFooter />
    </div>
  );
}
