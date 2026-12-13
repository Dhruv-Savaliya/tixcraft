'use client';

import Link from 'next/link';
import { TicketPreview } from '@/components/ticket-preview';
import { useUpcomingPreview } from '@/hooks/use-upcoming-preview';
import { TiltTicket } from './tilt-ticket';

const primary =
  'inline-flex min-h-12 items-center rounded-lg bg-[var(--tix-primary)] px-6 text-base font-semibold text-[var(--tix-on-primary)] transition-colors hover:bg-[var(--tix-primary-hover)]';
const ghost =
  'inline-flex min-h-12 items-center rounded-lg border border-white/30 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10';

/** Dark stage: the event is the visual. No photo asset yet, so one violet spotlight only. */
export function HomeHero() {
  const { data } = useUpcomingPreview();
  const next = data?.items[0];

  return (
    <section
      aria-label="Welcome"
      className="relative overflow-hidden rounded-3xl bg-[#0e0b1a] px-6 py-12 text-white sm:px-12 sm:py-16 lg:py-20"
      style={{
        backgroundImage:
          'radial-gradient(60% 70% at 78% 40%, rgba(139,92,246,0.32), transparent 70%)',
      }}
    >
      <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-7">
          <h1 className="text-5xl leading-[1.02] font-semibold tracking-tight sm:text-6xl lg:text-7xl">
            Find something worth showing up for.
          </h1>
          <p className="max-w-prose text-lg text-white/75">
            Real events, clear INR prices, and seats that are checked the moment you book. Cancel
            any time before the event starts.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/events" className={primary}>
              Explore events
            </Link>
            <a href="#how-heading" className={ghost}>
              How Tixcraft works
            </a>
          </div>
        </div>
        <div className="min-h-[22rem]">
          {next ? <TiltTicket event={next} /> : <TicketPreview />}
        </div>
      </div>
    </section>
  );
}
