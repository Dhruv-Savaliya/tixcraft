'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';

function NavLink({ href, children }: { href: string; children: string }) {
  const pathname = usePathname();
  const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'rounded-lg px-3 py-1.5 font-medium transition-colors',
        active
          ? 'bg-[var(--tix-tint)] text-[var(--tix-primary-text)]'
          : 'text-[var(--tix-muted)] hover:bg-[var(--tix-tint)] hover:text-[var(--tix-text)]',
      )}
    >
      {children}
    </Link>
  );
}

export function MainNav({ className }: { className?: string }) {
  const { user, ready, logout } = useAuth();
  const router = useRouter();

  return (
    <nav
      aria-label="Primary"
      className={cn('flex min-h-11 flex-wrap items-center gap-1 text-sm', className)}
    >
      {user ? (
        <>
          <NavLink href="/events">Events</NavLink>
          <NavLink href="/bookings">My bookings</NavLink>
          <NavLink href="/profile">Account</NavLink>
          {user.role === 'ADMIN' && <NavLink href="/admin/events">Admin</NavLink>}
          <span className="hidden max-w-48 truncate px-3 text-[var(--tix-muted)] md:inline">
            {user.email}
          </span>
          <Button
            variant="secondary"
            onClick={() => {
              logout();
              router.push('/login');
            }}
          >
            Log out
          </Button>
        </>
      ) : (
        <>
          <NavLink href="/events">Explore events</NavLink>
          <NavLink href="/about">About</NavLink>
          {ready && (
            <>
              <NavLink href="/login">Log in</NavLink>
              <Link
                href="/register"
                className="rounded-lg bg-[var(--tix-primary)] px-4 py-2 font-semibold text-[var(--tix-on-primary)] transition-colors hover:bg-[var(--tix-primary-hover)]"
              >
                Create account
              </Link>
            </>
          )}
        </>
      )}
    </nav>
  );
}
