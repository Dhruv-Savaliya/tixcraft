'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { CalendarClock, MapPin } from 'lucide-react';
import { CategoryArt } from '@/components/category-art';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth';
import { timeUntil } from '@/lib/discovery';
import { formatDateTime, formatInr } from '@/lib/format';
import { listEvents } from '@/services/events';

const SHOWN = 3;

/** Real upcoming events for signed-in customers. Visitors see nothing: the events API is protected. */
export function HomeUpcoming() {
  const { token } = useAuth();
  const [now] = useState(() => new Date());
  const query = useQuery({
    queryKey: ['home-upcoming'],
    queryFn: () => listEvents(token ?? ''),
    enabled: Boolean(token),
  });

  if (!token) return null;
  const events = query.data?.items.slice(0, SHOWN);

  return (
    <section aria-labelledby="coming-up" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="coming-up" className="text-3xl font-semibold">
          Coming up
        </h2>
        <Link
          href="/events"
          className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--tix-primary)] underline-offset-2 hover:underline"
        >
          See all events
        </Link>
      </div>
      {query.isPending && (
        <div className="grid gap-4 sm:grid-cols-3" aria-busy="true">
          <Skeleton className="h-64" />
          <Skeleton className="hidden h-64 sm:block" />
          <Skeleton className="hidden h-64 sm:block" />
        </div>
      )}
      {query.isError && (
        <p className="text-[var(--tix-muted)]">Could not load events right now. Try again later.</p>
      )}
      {events && events.length === 0 && (
        <p className="text-[var(--tix-muted)]">No upcoming events yet. Check back soon.</p>
      )}
      {events && events.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-3">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                href="/events"
                className="group block overflow-hidden rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] transition-transform hover:-translate-y-0.5"
              >
                <CategoryArt category={event.category} variant={event.id} className="h-32" />
                <div className="space-y-1.5 p-4">
                  <p className="text-xs font-medium text-[var(--tix-primary)]">
                    {timeUntil(event.startsAt, now)} ·{' '}
                    <span className="capitalize">{event.category}</span>
                  </p>
                  <p className="text-lg leading-snug font-semibold">{event.name}</p>
                  <p className="flex items-center gap-1.5 text-sm text-[var(--tix-muted)]">
                    <MapPin className="size-4 shrink-0" aria-hidden="true" />
                    {event.venue}
                  </p>
                  <p className="flex items-center gap-1.5 text-sm text-[var(--tix-muted)]">
                    <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
                    {formatDateTime(event.startsAt)}
                  </p>
                  <p className="pt-1 font-semibold">
                    {event.ticketPriceMinor === 0 ? 'Free' : formatInr(event.ticketPriceMinor)}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
