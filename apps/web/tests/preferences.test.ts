import { beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_RECENT,
  clearPreferences,
  readPreferences,
  recordViewed,
  setCategories,
  toggleSaved,
} from '@/lib/preferences';

const snap = (id: string) => ({
  id,
  eventCode: id.toUpperCase(),
  name: `Event ${id}`,
  venue: 'Hall',
  category: 'music',
  startsAt: '2026-12-20T12:00:00.000Z',
  ticketPriceMinor: 0,
});

describe('preferences store', () => {
  beforeEach(() => window.localStorage.clear());

  it('starts empty', () => {
    expect(readPreferences('u1')).toEqual({ categories: [], saved: [], recent: [] });
  });

  it('keeps each user separate', () => {
    setCategories('u1', ['music']);
    expect(readPreferences('u2').categories).toEqual([]);
  });

  it('normalises and de-duplicates categories', () => {
    setCategories('u1', ['Music', 'music', ' sports ']);
    expect(readPreferences('u1').categories).toEqual(['music', 'sports']);
  });

  it('toggles a saved event on and off', () => {
    toggleSaved('u1', snap('a'));
    expect(readPreferences('u1').saved.map((e) => e.id)).toEqual(['a']);
    toggleSaved('u1', snap('a'));
    expect(readPreferences('u1').saved).toEqual([]);
  });

  it('records recently viewed newest first without duplicates, capped', () => {
    for (let i = 0; i < MAX_RECENT + 3; i += 1) recordViewed('u1', snap(`e${i}`));
    recordViewed('u1', snap('e5'));
    const recent = readPreferences('u1').recent;
    expect(recent).toHaveLength(MAX_RECENT);
    expect(recent[0]?.id).toBe('e5');
    expect(new Set(recent.map((e) => e.id)).size).toBe(MAX_RECENT);
  });

  it('reset clears everything for that user only', () => {
    setCategories('u1', ['music']);
    toggleSaved('u1', snap('a'));
    setCategories('u2', ['sports']);
    clearPreferences('u1');
    expect(readPreferences('u1')).toEqual({ categories: [], saved: [], recent: [] });
    expect(readPreferences('u2').categories).toEqual(['sports']);
  });

  it('survives corrupt storage', () => {
    window.localStorage.setItem('tixcraft:prefs:u1', '{not json');
    expect(readPreferences('u1')).toEqual({ categories: [], saved: [], recent: [] });
  });
});
