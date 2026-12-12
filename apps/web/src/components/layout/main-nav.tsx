'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';

const linkClass =
  'rounded-lg px-3 py-1.5 font-medium text-[var(--tix-text)] hover:bg-slate-100 dark:hover:bg-slate-800';

export function MainNav() {
  const { user, ready, logout } = useAuth();
  const router = useRouter();

  return (
    <nav aria-label="Primary" className="flex flex-wrap items-center gap-2 text-sm">
      <Link href="/" className={linkClass}>
        System Status
      </Link>
      {user && (
        <>
          <Link href="/events" className={linkClass}>
            Events
          </Link>
          <Link href="/bookings" className={linkClass}>
            My Bookings
          </Link>
          {user.role === 'ADMIN' && (
            <Link href="/admin/events" className={linkClass}>
              Admin
            </Link>
          )}
          <span className="hidden px-2 text-[var(--tix-muted)] sm:inline">{user.email}</span>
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
      )}
      {ready && !user && (
        <>
          <Link href="/login" className={linkClass}>
            Log in
          </Link>
          <Link href="/register" className={linkClass}>
            Register
          </Link>
        </>
      )}
    </nav>
  );
}
