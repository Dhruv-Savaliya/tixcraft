'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import { BrandLogo } from './brand-logo';
import { DashboardShell } from './dashboard-shell';
import { PublicNav } from './public-nav';
import { ServerWakingNotice } from './server-waking-notice';
import { SiteFooter } from './site-footer';
import { ThemeSelector } from './theme-selector';

const AUTH_PREFIXES = [
  '/login',
  '/register',
  '/check-inbox',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/auth',
];
const ALWAYS_DASHBOARD = ['/bookings', '/profile', '/admin'];

const startsWithAny = (path: string, prefixes: string[]) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));

const SkipLink = () => (
  <a
    href="#content"
    className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-[var(--tix-surface)] focus:px-4 focus:py-2"
  >
    Skip to content
  </a>
);

/** Picks one of three layouts: authentication, signed-in dashboard, or public site. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const root = 'min-h-screen bg-[var(--tix-bg)] text-[var(--tix-text)]';

  if (startsWithAny(pathname, AUTH_PREFIXES)) {
    return (
      <div className={`${root} flex flex-col`}>
        <SkipLink />
        <header className="flex items-center justify-between px-4 py-4 sm:px-8">
          <BrandLogo />
          <ThemeSelector />
        </header>
        <ServerWakingNotice />
        <main id="content" className="flex-1 px-4 pb-10 sm:px-8">
          {children}
        </main>
      </div>
    );
  }

  if (startsWithAny(pathname, ALWAYS_DASHBOARD) || (user && pathname.startsWith('/events'))) {
    return (
      <div className={root}>
        <SkipLink />
        <ServerWakingNotice />
        <DashboardShell>{children}</DashboardShell>
      </div>
    );
  }

  return (
    <div className={`${root} flex flex-col`}>
      <SkipLink />
      <PublicNav />
      <ServerWakingNotice />
      <main id="content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
