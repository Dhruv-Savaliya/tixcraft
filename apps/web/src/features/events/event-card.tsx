import { useState } from 'react';
import { CalendarClock, MapPin } from 'lucide-react';
import type { EventResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { formatDateTime, formatInr } from '@/lib/format';

interface EventCardProps {
  event: EventResponse;
  onBook: (event: EventResponse) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const [now] = useState(() => Date.now());
  const started = new Date(event.startsAt).getTime() <= now;
  const soldOut = event.seatsAvailable <= 0;
  const label = started ? 'Started' : soldOut ? 'Sold out' : 'Book';

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--tix-muted)]">
          {event.eventCode}
        </p>
        <h2 className="text-lg font-semibold">{event.name}</h2>
        <p className="text-xs capitalize text-[var(--tix-muted)]">{event.category}</p>
      </div>
      <p className="flex items-center gap-2 text-sm text-[var(--tix-muted)]">
        <MapPin className="h-4 w-4" aria-hidden="true" />
        {event.venue}
      </p>
      <p className="flex items-center gap-2 text-sm text-[var(--tix-muted)]">
        <CalendarClock className="h-4 w-4" aria-hidden="true" />
        {formatDateTime(event.startsAt)}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2">
        <div>
          <p className="font-semibold">{formatInr(event.ticketPriceMinor)}</p>
          <p className="text-xs text-[var(--tix-muted)]">{event.seatsAvailable} seats left</p>
        </div>
        <Button
          disabled={started || soldOut}
          onClick={() => onBook(event)}
          aria-label={label === 'Book' ? `Book ${event.name}` : label}
        >
          {label}
        </Button>
      </div>
    </article>
  );
}
