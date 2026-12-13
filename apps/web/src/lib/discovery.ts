import type { EventResponse } from '@tixcraft/contracts';

const IST_OFFSET_MS = 5.5 * 3_600_000; // India has no daylight saving
const DAY_MS = 86_400_000;

export const isFree = (event: Pick<EventResponse, 'ticketPriceMinor'>) =>
  event.ticketPriceMinor === 0;

/**
 * "This weekend" in India Standard Time: the coming Saturday 00:00 to Sunday 23:59:59.999.
 * During the weekend itself it starts now, so events that already began are not offered.
 */
export function weekendWindow(now: Date): { from: Date; to: Date } {
  const ist = new Date(now.getTime() + IST_OFFSET_MS); // read UTC fields as IST wall time
  const day = ist.getUTCDay(); // 0 = Sunday
  const midnightIst = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
  const daysToSaturday = day === 0 ? -1 : (6 - day + 7) % 7;
  const saturday = midnightIst + daysToSaturday * DAY_MS - IST_OFFSET_MS;
  const to = new Date(saturday + 2 * DAY_MS - 1);
  const from = new Date(Math.max(saturday, now.getTime()));
  return { from, to };
}

export function isThisWeekend(event: Pick<EventResponse, 'startsAt'>, now: Date): boolean {
  const { from, to } = weekendWindow(now);
  const at = new Date(event.startsAt).getTime();
  return at >= from.getTime() && at <= to.getTime();
}

/** Human countdown from the event's real start time. `startsAt <= now` counts as started. */
export function timeUntil(startsAt: string, now: Date): string {
  const ms = new Date(startsAt).getTime() - now.getTime();
  if (ms <= 0) return 'Started';
  const days = Math.floor(ms / DAY_MS);
  if (days >= 1) return `Starts in ${days} ${days === 1 ? 'day' : 'days'}`;
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  if (hours >= 1) return `Starts in ${hours} h ${minutes} min`;
  if (minutes >= 1) return `Starts in ${minutes} min`;
  return 'Starts in under a minute';
}

export const isBookable = (event: EventResponse, now: Date) =>
  new Date(event.startsAt).getTime() > now.getTime() && event.seatsAvailable > 0;

/** Deterministic "for you": bookable events in the user's chosen categories, soonest first. */
export function recommendFor(
  events: EventResponse[],
  categories: string[],
  now: Date,
): EventResponse[] {
  const wanted = new Set(categories.map((c) => c.trim().toLowerCase()));
  if (wanted.size === 0) return [];
  return events
    .filter((e) => wanted.has(e.category.toLowerCase()) && isBookable(e, now))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function uniqueCategories(events: Pick<EventResponse, 'category'>[]): string[] {
  return [...new Set(events.map((e) => e.category.trim().toLowerCase()))].sort();
}
