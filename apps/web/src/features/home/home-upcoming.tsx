'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, CalendarClock, MapPin } from 'lucide-react';
import type { EventResponse } from '@tixcraft/contracts';
import { CategoryArt } from '@/components/category-art';
import { Skeleton } from '@/components/ui/skeleton';
import { useUpcomingPreview } from '@/hooks/use-upcoming-preview';
import { cn } from '@/lib/cn';
import { timeUntil } from '@/lib/discovery';
import { formatDateTime, formatInr } from '@/lib/format';

const SHOWN = 3;

function Tile({ event, now, large }: { event: EventResponse; now: Date; large: boolean }) {
  return (
    <Link
      href="/events"
      className={cn(
        'group relative flex min-h-64 flex-col justify-end overflow-hidden rounded-3xl border border-[var(--tix-border)] bg-[var(--tix-surface)]',
        large && 'lg:col-span-2 lg:row-span-2 lg:min-h-[34rem]',
        !large && 'lg:col-span-2',
      )}
    >
      <CategoryArt
        category={event.category}
        variant={event.id}
        className="absolute inset-0 transition-transform duration-500 group-hover:scale-105"
      />
      <div className="relative bg-gradient-to-t from-black/85 via-black/50 to-transparent p-6 pt-24 text-white">
        <p className="text-sm font-medium text-[var(--tix-primary)]">
          {timeUntil(event.startsAt, now)} · <span className="capitalize">{event.category}</span>
        </p>
        <p
          className={cn('mt-1 leading-tight font-bold', large ? 'text-4xl' : 'text-2xl')}
          style={{ fontFamily: 'var(--tix-font-display)' }}
        >
          {event.name}
        </p>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-white/80">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          {event.venue}
        </p>
        <p className="flex items-center gap-1.5 text-sm text-white/80">
          <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
          {formatDateTime(event.startsAt)}
        </p>
        <p className="mt-3 flex items-center justify-between text-lg font-semibold">
          {event.ticketPriceMinor === 0 ? 'Free' : formatInr(event.ticketPriceMinor)}
          <ArrowUpRight className="size-6 text-[var(--tix-primary)]" aria-hidden="true" />
        </p>
      </div>
    </Link>
  );
}

/** Bento of the next real events. Visitors read the public endpoint; nothing is invented. */
export function HomeUpcoming() {
  const [now] = useState(() => new Date());
  const query = useUpcomingPreview();
  const events = query.data?.items.slice(0, SHOWN);

  return (
    <section aria-labelledby="coming-up" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2
          id="coming-up"
          className="text-4xl font-extrabold tracking-tight sm:text-5xl"
          style={{ fontFamily: 'var(--tix-font-display)' }}
        >
          Coming up
        </h2>
        <Link
          href="/events"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--tix-primary-text)] underline-offset-4 hover:underline"
        >
          See all events
        </Link>
      </div>
      {query.isPending && (
        <div className="grid gap-4 lg:grid-cols-4" aria-busy="true">
          <Skeleton className="h-72 lg:col-span-2 lg:row-span-2 lg:h-[34rem]" />
          <Skeleton className="hidden h-64 lg:col-span-2 lg:block" />
          <Skeleton className="hidden h-64 lg:col-span-2 lg:block" />
        </div>
      )}
      {query.isError && (
        <p className="text-[var(--tix-muted)]">Could not load events right now. Try again later.</p>
      )}
      {events && events.length === 0 && (
        <p className="text-[var(--tix-muted)]">No upcoming events yet. Check back soon.</p>
      )}
      {events && events.length > 0 && (
        <ul className="grid gap-4 lg:grid-cols-4">
          {events.map((event, i) => (
            <li key={event.id} className={cn('contents')}>
              <Tile event={event} now={now} large={i === 0} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
