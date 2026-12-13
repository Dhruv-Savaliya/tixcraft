import { useState } from 'react';
import { CalendarClock, MapPin } from 'lucide-react';
import type { EventResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { CategoryArt } from '@/components/category-art';
import { formatDateTime, formatInr } from '@/lib/format';
import { timeUntil } from '@/lib/discovery';
import { SaveButton } from './save-button';

interface EventCardProps {
  event: EventResponse;
  onBook: (event: EventResponse) => void;
  saved?: boolean;
  onToggleSave?: (event: EventResponse) => void;
}

/** Below this many seats the count gets the "running low" colour. */
const LOW_SEATS = 5;

export function EventCard({ event, onBook, saved = false, onToggleSave }: EventCardProps) {
  const [now] = useState(() => Date.now());
  const started = new Date(event.startsAt).getTime() <= now;
  const soldOut = event.seatsAvailable <= 0;
  const low = !soldOut && event.seatsAvailable <= LOW_SEATS;
  const label = started ? 'Started' : soldOut ? 'Sold out' : 'Book';

  return (
    <article className="tix-ticket flex flex-col [--tix-tear:calc(100%-5rem)]">
      <div className="relative">
        <CategoryArt
          category={event.category}
          variant={event.id}
          className="h-28 rounded-t-[1.2rem]"
        />
        <p className="absolute bottom-3 left-4 text-sm font-semibold tracking-wide text-white capitalize drop-shadow">
          {event.category}
        </p>
        {onToggleSave && (
          <SaveButton
            name={event.name}
            saved={saved}
            onToggle={() => onToggleSave(event)}
            className="absolute top-2 right-2"
          />
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-medium text-[var(--tix-primary-text)]">
            {timeUntil(event.startsAt, new Date(now))}
          </p>
          <p className="text-xs text-[var(--tix-muted)]">{event.eventCode}</p>
        </div>
        <h2 className="text-xl leading-snug font-semibold">{event.name}</h2>
        <div className="mt-auto space-y-1.5 text-sm text-[var(--tix-muted)]">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            {event.venue}
          </p>
          <p className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
            {formatDateTime(event.startsAt)}
          </p>
        </div>
      </div>

      <div className="tix-tear mx-5" />

      <div className="flex h-20 items-center justify-between gap-3 px-5">
        <div className="leading-tight">
          <p className="text-lg font-semibold" style={{ fontFamily: 'var(--tix-font-display)' }}>
            {event.ticketPriceMinor === 0 ? 'Free' : formatInr(event.ticketPriceMinor)}
          </p>
          <p
            className={
              low
                ? 'mt-0.5 inline-block rounded bg-[var(--tix-marquee-bg)] px-1.5 text-xs font-medium text-[var(--tix-marquee)]'
                : 'text-xs text-[var(--tix-muted)]'
            }
          >
            {soldOut
              ? 'No seats left'
              : `${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} left`}
          </p>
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
