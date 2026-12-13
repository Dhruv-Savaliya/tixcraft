import { describe, expect, it } from 'vitest';
import {
  isFree,
  isThisWeekend,
  recommendFor,
  timeUntil,
  uniqueCategories,
  weekendWindow,
} from '@/lib/discovery';

const ev = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  eventCode: 'EVT-1',
  name: 'Show',
  venue: 'Hall',
  category: 'music',
  startsAt: '2026-12-20T12:00:00.000Z',
  ticketPriceMinor: 50000,
  seatsAvailable: 10,
  ...over,
});

// Sunday 13 Dec 2026, 20:00 IST.
const SUN_EVENING = new Date('2026-12-13T14:30:00.000Z');
// Wednesday 16 Dec 2026, 10:00 IST.
const WED = new Date('2026-12-16T04:30:00.000Z');

describe('isFree', () => {
  it('is true only for a zero price', () => {
    expect(isFree(ev({ ticketPriceMinor: 0 }))).toBe(true);
    expect(isFree(ev({ ticketPriceMinor: 100 }))).toBe(false);
  });
});

describe('weekendWindow (IST)', () => {
  it('on a weekday spans the coming Saturday 00:00 to Sunday 24:00 IST', () => {
    const { from, to } = weekendWindow(WED);
    expect(from.toISOString()).toBe('2026-12-18T18:30:00.000Z'); // Sat 19 Dec 00:00 IST
    expect(to.toISOString()).toBe('2026-12-20T18:29:59.999Z'); // Sun 20 Dec 23:59:59.999 IST
  });

  it('during the weekend starts now and ends Sunday night', () => {
    const { from, to } = weekendWindow(SUN_EVENING);
    expect(from.getTime()).toBe(SUN_EVENING.getTime());
    expect(to.toISOString()).toBe('2026-12-13T18:29:59.999Z');
  });
});

describe('isThisWeekend', () => {
  it('matches events inside the window only', () => {
    expect(isThisWeekend(ev({ startsAt: '2026-12-19T10:00:00.000Z' }), WED)).toBe(true);
    expect(isThisWeekend(ev({ startsAt: '2026-12-17T10:00:00.000Z' }), WED)).toBe(false);
    expect(isThisWeekend(ev({ startsAt: '2026-12-21T10:00:00.000Z' }), WED)).toBe(false);
  });
});

describe('timeUntil', () => {
  const at = (ms: number) => new Date(WED.getTime() + ms).toISOString();
  it('describes days, hours and minutes', () => {
    expect(timeUntil(at(3 * 86_400_000 + 4 * 3_600_000), WED)).toBe('Starts in 3 days');
    expect(timeUntil(at(86_400_000), WED)).toBe('Starts in 1 day');
    expect(timeUntil(at(5 * 3_600_000 + 20 * 60_000), WED)).toBe('Starts in 5 h 20 min');
    expect(timeUntil(at(12 * 60_000), WED)).toBe('Starts in 12 min');
    expect(timeUntil(at(20_000), WED)).toBe('Starts in under a minute');
  });
  it('says started at or after the start time (startsAt <= now is started)', () => {
    expect(timeUntil(at(0), WED)).toBe('Started');
    expect(timeUntil(at(-1000), WED)).toBe('Started');
  });
});

describe('recommendFor', () => {
  const events = [
    ev({ id: 'a', category: 'music', startsAt: '2026-12-22T10:00:00.000Z' }),
    ev({ id: 'b', category: 'music', startsAt: '2026-12-18T10:00:00.000Z' }),
    ev({ id: 'c', category: 'sports', startsAt: '2026-12-17T10:00:00.000Z' }),
    ev({ id: 'd', category: 'music', seatsAvailable: 0 }),
    ev({ id: 'e', category: 'music', startsAt: '2026-12-01T10:00:00.000Z' }),
  ];
  it('returns nothing without preferences', () => {
    expect(recommendFor(events, [], WED)).toEqual([]);
  });
  it('keeps bookable events in preferred categories, soonest first', () => {
    expect(recommendFor(events, ['MUSIC'], WED).map((e) => e.id)).toEqual(['b', 'a']);
  });
});

describe('uniqueCategories', () => {
  it('lists distinct lowercase categories alphabetically', () => {
    expect(
      uniqueCategories([
        ev({ category: 'Sports' }),
        ev({ category: 'music' }),
        ev({ category: 'music' }),
      ]),
    ).toEqual(['music', 'sports']);
  });
});
