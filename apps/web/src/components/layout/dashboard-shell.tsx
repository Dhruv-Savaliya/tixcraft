'use client';

import {
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Ticket,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { readCollapsed, subscribeCollapsed, writeCollapsed } from '@/lib/sidebar-pref';
import { BrandLogo } from './brand-logo';
import { ThemeSelector } from './theme-selector';

const ITEMS = [
  { href: '/events', label: 'Explore events', Icon: Compass, admin: false },
  { href: '/bookings', label: 'My bookings', Icon: Ticket, admin: false },
  { href: '/profile', label: 'Account', Icon: UserRound, admin: false },
  { href: '/admin/events', label: 'Admin', Icon: LayoutDashboard, admin: true },
];

function NavItems({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  return (
    <ul className="space-y-1">
      {ITEMS.filter((i) => !i.admin || user?.role === 'ADMIN').map(({ href, label, Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              title={collapsed ? label : undefined}
              aria-label={collapsed ? label : undefined}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                collapsed && 'justify-center px-0',
                active
                  ? 'bg-[var(--tix-primary)] text-[var(--tix-on-primary)]'
                  : 'text-[var(--tix-muted)] hover:bg-[var(--tix-tint)] hover:text-[var(--tix-text)]',
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              {!collapsed && <span>{label}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Signed-in workspace: floating collapsible sidebar on desktop, a menu sheet on phones. */
export function DashboardShell({ children }: { children: ReactNode }) {
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const [menu, setMenu] = useState(false);
  const { user, logout } = useAuth();
  const router = useRouter();
  const signOut = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="flex min-h-screen">
      <aside
        aria-label="Workspace"
        className={cn(
          'sticky top-3 m-3 hidden h-[calc(100dvh-1.5rem)] shrink-0 flex-col rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-3 transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[72px]' : 'w-[248px]',
        )}
      >
        <div
          className={cn(
            'flex items-center px-1 py-2',
            collapsed ? 'justify-center' : 'justify-between',
          )}
        >
          <BrandLogo compact={collapsed} />
        </div>
        <nav aria-label="Primary" className="mt-4 flex-1">
          <NavItems collapsed={collapsed} />
        </nav>
        <div className="space-y-2">
          {!collapsed && (
            <>
              <p className="truncate px-2 text-xs text-[var(--tix-muted)]">
                {user?.name ?? user?.email}
              </p>
              <ThemeSelector />
            </>
          )}
          <button
            type="button"
            onClick={signOut}
            title="Log out"
            aria-label="Log out"
            className={cn(
              'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-[var(--tix-muted)] hover:bg-[var(--tix-tint)] hover:text-[var(--tix-text)]',
              collapsed && 'justify-center px-0',
            )}
          >
            <LogOut className="size-5 shrink-0" aria-hidden="true" />
            {!collapsed && 'Log out'}
          </button>
          <button
            type="button"
            onClick={() => writeCollapsed(!collapsed)}
            aria-pressed={collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-[var(--tix-muted)] hover:bg-[var(--tix-tint)]',
              collapsed && 'justify-center px-0',
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-5" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="size-5" aria-hidden="true" />
            )}
            {!collapsed && 'Collapse'}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-[var(--tix-border)] bg-[var(--tix-bg)]/90 px-4 py-2 backdrop-blur lg:hidden">
          <BrandLogo />
          <button
            type="button"
            className="ml-auto inline-flex size-11 items-center justify-center rounded-lg hover:bg-[var(--tix-tint)]"
            aria-label="Open menu"
            onClick={() => setMenu(true)}
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
        </div>
        <main id="content" className="px-4 py-6 sm:px-8 sm:py-8 xl:px-12">
          {children}
        </main>
      </div>

      {menu && (
        <Dialog title="Menu" onClose={() => setMenu(false)}>
          <nav aria-label="Mobile primary" className="space-y-4">
            <NavItems collapsed={false} onNavigate={() => setMenu(false)} />
            <ThemeSelector />
            <button
              type="button"
              onClick={signOut}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-[var(--tix-border)] px-3 text-sm font-medium"
            >
              <LogOut className="size-5" aria-hidden="true" />
              Log out
            </button>
          </nav>
        </Dialog>
      )}
    </div>
  );
}
