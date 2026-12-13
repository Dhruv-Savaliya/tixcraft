'use client';

import Link from 'next/link';
import { TicketPreview } from '@/components/ticket-preview';
import { CategoryArt } from '@/components/category-art';
import { useUpcomingPreview } from '@/hooks/use-upcoming-preview';
import { TiltTicket } from './tilt-ticket';

const lime =
  'inline-flex min-h-14 items-center rounded-full bg-[var(--tix-primary)] px-8 text-base font-bold text-[var(--tix-on-primary)] transition-transform hover:scale-[1.03] active:scale-95';
const ghost =
  'inline-flex min-h-14 items-center rounded-full border border-white/30 px-8 text-base font-semibold text-white transition-colors hover:bg-white/10';

/** Dark stage, oversized type, one real event on a tilting ticket with layered artwork behind. */
export function HomeHero() {
  const { data } = useUpcomingPreview();
  const items = data?.items ?? [];
  const next = items[0];

  return (
    <section
      aria-label="Welcome"
      className="relative overflow-hidden rounded-[2rem] bg-[#09090b] px-6 py-14 text-[#fafafa] sm:px-12 sm:py-20 lg:px-16"
      style={{
        backgroundImage:
          'radial-gradient(50% 60% at 85% 35%, rgba(212,250,69,0.16), transparent 70%)',
      }}
    >
      <div className="grid items-center gap-14 lg:grid-cols-[1.5fr_0.8fr]">
        <div className="space-y-8">
          <h1
            className="text-[clamp(3rem,8vw,7.5rem)] leading-[0.86] font-extrabold tracking-[-0.04em] uppercase"
            style={{ fontFamily: 'var(--tix-font-display)' }}
          >
            <span className="tix-rise">
              <span>Don&apos;t just watch.</span>
            </span>
            <span
              className="tix-rise text-[var(--tix-primary)]"
              style={{ ['--d' as string]: '140ms' }}
            >
              <span>Be there.</span>
            </span>
          </h1>
          <p className="max-w-xl text-lg text-white/70 sm:text-xl">
            Discover unforgettable experiences. Find your people. Make your next memory.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/events" className={lime}>
              Explore events
            </Link>
            <a href="#how-heading" className={ghost}>
              How Tixcraft works
            </a>
          </div>
        </div>

        <div className="relative min-h-[24rem]">
          {next && (
            <>
              <CategoryArt
                category={items[1]?.category ?? next.category}
                variant="back"
                className="absolute top-6 left-6 hidden h-64 w-56 rotate-6 rounded-2xl opacity-70 lg:block"
              />
              <CategoryArt
                category={items[2]?.category ?? next.category}
                variant="mid"
                className="absolute top-2 left-1 hidden h-64 w-56 -rotate-6 rounded-2xl opacity-80 lg:block"
              />
            </>
          )}
          <div className="relative">{next ? <TiltTicket event={next} /> : <TicketPreview />}</div>
        </div>
      </div>
    </section>
  );
}
