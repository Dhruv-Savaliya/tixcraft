'use client';

import Link from 'next/link';
import { useState, type PointerEvent } from 'react';
import { CalendarClock, MapPin } from 'lucide-react';
import type { EventResponse } from '@tixcraft/contracts';
import { CategoryArt } from '@/components/category-art';
import { useMediaQuery } from '@/hooks/use-media-query';
import { timeUntil } from '@/lib/discovery';
import { formatDateTime, formatInr } from '@/lib/format';

const MAX_TILT = 6; // degrees: enough to feel physical, never enough to hurt legibility

/**
 * A real upcoming event on a ticket that tilts a few degrees toward the pointer (CSS 3D, no
 * library). Tilt is off for touch, small screens and reduced-motion users; the ticket is
 * fully usable without it.
 */
export function TiltTicket({ event }: { event: EventResponse }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [now] = useState(() => new Date());
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const fine = useMediaQuery('(hover: hover) and (pointer: fine) and (min-width: 1024px)');
  const live = fine && !reduced;

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (!live) return;
    const box = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - box.left) / box.width - 0.5;
    const py = (e.clientY - box.top) / box.height - 0.5;
    setTilt({ x: -py * 2 * MAX_TILT, y: px * 2 * MAX_TILT });
  }

  return (
    <div
      onPointerMove={onMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="mx-auto w-full max-w-sm [perspective:1100px]"
    >
      <Link
        href="/events"
        aria-label={`${event.name}, see events`}
        style={{
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          transition: live ? 'transform 120ms ease-out' : undefined,
        }}
        className="tix-ticket block overflow-hidden bg-[var(--tix-surface)] text-[var(--tix-text)] shadow-2xl [--tix-tear:72%] [transform-style:preserve-3d]"
      >
        <CategoryArt category={event.category} variant={event.id} className="h-28" />
        <div className="space-y-3 p-6">
          <p className="text-xs font-semibold tracking-wide text-[var(--tix-primary-text)] uppercase">
            Next up · {timeUntil(event.startsAt, now)}
          </p>
          <p
            className="text-2xl leading-tight font-semibold"
            style={{ fontFamily: 'var(--tix-font-display)' }}
          >
            {event.name}
          </p>
          <p className="flex items-center gap-2 text-sm text-[var(--tix-muted)]">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            {event.venue}
          </p>
          <p className="flex items-center gap-2 text-sm text-[var(--tix-muted)]">
            <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
            {formatDateTime(event.startsAt)}
          </p>
        </div>
        <div className="tix-tear mx-5" />
        <p
          className="p-6 pt-5 text-xl font-semibold"
          style={{ fontFamily: 'var(--tix-font-display)' }}
        >
          {event.ticketPriceMinor === 0
            ? 'Free'
            : `${formatInr(event.ticketPriceMinor)} per ticket`}
        </p>
      </Link>
    </div>
  );
}
