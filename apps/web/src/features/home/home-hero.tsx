'use client';

import Link from 'next/link';
import { TicketPreview } from '@/components/ticket-preview';
import { useAuth } from '@/lib/auth';

const primary =
  'inline-flex min-h-11 items-center rounded-lg bg-[var(--tix-primary)] px-5 py-2 text-sm font-medium text-[var(--tix-on-primary)] transition-colors hover:bg-[var(--tix-primary-hover)]';
const secondary =
  'inline-flex min-h-11 items-center rounded-lg border border-[var(--tix-border)] bg-[var(--tix-surface)] px-5 py-2 text-sm font-medium transition-colors hover:bg-[var(--tix-tint)]';

export function HomeHero() {
  const { user, ready } = useAuth();

  return (
    <section
      aria-label="Welcome"
      className="grid items-center gap-10 py-4 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:py-10"
    >
      <div className="space-y-6">
        <h1 className="text-5xl leading-[1.05] font-semibold sm:text-6xl">
          Find an event. Reserve your seats.
        </h1>
        <p className="max-w-prose text-lg text-[var(--tix-muted)]">
          Browse what is on, pick how many tickets you need, and cancel any time before the event
          starts. Seats go back on sale the moment you cancel.
        </p>
        <div className="flex flex-wrap gap-3">
          {user ? (
            <>
              <Link href="/events" className={primary}>
                Browse events
              </Link>
              <Link href="/bookings" className={secondary}>
                My bookings
              </Link>
            </>
          ) : (
            ready && (
              <>
                <Link href="/register" className={primary}>
                  Create account
                </Link>
                <Link href="/login" className={secondary}>
                  Log in
                </Link>
              </>
            )
          )}
        </div>
      </div>
      <TicketPreview />
    </section>
  );
}
