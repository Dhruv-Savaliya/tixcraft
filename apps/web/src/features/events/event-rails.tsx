import { CalendarClock, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { CategoryArt } from '@/components/category-art';
import { timeUntil } from '@/lib/discovery';
import { formatDateTime, formatInr } from '@/lib/format';
import type { EventSnapshot } from '@/lib/preferences';
import { SaveButton } from './save-button';

export type RailEvent = EventSnapshot & { seatsAvailable?: number };

interface RailProps {
  id: string;
  title: string;
  hint?: string;
  children: ReactNode;
}

export function Rail({ id, title, hint, children }: RailProps) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div>
        <h2 id={id} className="text-2xl font-semibold">
          {title}
        </h2>
        {hint && <p className="text-sm text-[var(--tix-muted)]">{hint}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

interface RailCardProps {
  event: RailEvent;
  now: Date;
  saved: boolean;
  onOpen: (event: RailEvent) => void;
  onToggleSave: (event: RailEvent) => void;
}

/** Compact horizontal card for shortlists. Seat counts only appear when freshly loaded. */
export function RailCard({ event, now, saved, onOpen, onToggleSave }: RailCardProps) {
  const sold = event.seatsAvailable !== undefined && event.seatsAvailable <= 0;
  return (
    <article className="flex overflow-hidden rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)]">
      <div className="relative w-24 shrink-0">
        <CategoryArt category={event.category} variant={event.id} className="h-full" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-4">
        <p className="text-xs font-medium text-[var(--tix-primary-text)]">
          {timeUntil(event.startsAt, now)} · <span className="capitalize">{event.category}</span>
        </p>
        <h3 className="line-clamp-2 text-base leading-snug font-semibold">{event.name}</h3>
        <p className="flex items-center gap-1.5 truncate text-xs text-[var(--tix-muted)]">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          {event.venue}
        </p>
        <p className="flex items-center gap-1.5 text-xs text-[var(--tix-muted)]">
          <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
          {formatDateTime(event.startsAt)}
        </p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">
            {event.ticketPriceMinor === 0 ? 'Free' : formatInr(event.ticketPriceMinor)}
          </p>
          <div className="flex items-center gap-1">
            <SaveButton
              name={event.name}
              saved={saved}
              onToggle={() => onToggleSave(event)}
              className="bg-transparent text-[var(--tix-text)] hover:bg-[var(--tix-tint)]"
            />
            <Button
              variant="secondary"
              disabled={sold}
              aria-label={sold ? 'Sold out' : `View ${event.name}`}
              onClick={() => onOpen(event)}
            >
              {sold ? 'Sold out' : 'View'}
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
