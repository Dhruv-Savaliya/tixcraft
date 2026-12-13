/**
 * Personalisation lives in this browser only (localStorage, keyed by user id). Nothing is sent
 * to the API, so it cannot affect bookings, and "reset" is a real delete. Saved and recent
 * events are snapshots without seat counts: availability is always re-read from the server.
 */
export interface EventSnapshot {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceMinor: number;
}

export interface Preferences {
  categories: string[];
  saved: EventSnapshot[];
  recent: EventSnapshot[];
}

export const MAX_RECENT = 6;
export const MAX_SAVED = 30;

const keyFor = (userId: string) => `tixcraft:prefs:${userId}`;
const empty = (): Preferences => ({ categories: [], saved: [], recent: [] });

export const preferencesKey = keyFor;

export function parsePreferences(raw: string | null): Preferences {
  try {
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return {
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      saved: Array.isArray(parsed.saved) ? parsed.saved : [],
      recent: Array.isArray(parsed.recent) ? parsed.recent : [],
    };
  } catch {
    return empty();
  }
}

export function readPreferences(userId: string): Preferences {
  try {
    return parsePreferences(window.localStorage.getItem(keyFor(userId)));
  } catch {
    return empty();
  }
}

function write(userId: string, prefs: Preferences): Preferences {
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(prefs));
  } catch {
    // Storage full or blocked: personalisation is optional, so fail quietly.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return prefs;
}

export const CHANGE_EVENT = 'tixcraft:prefs-changed';

export function setCategories(userId: string, categories: string[]): Preferences {
  const clean = [...new Set(categories.map((c) => c.trim().toLowerCase()).filter(Boolean))];
  return write(userId, { ...readPreferences(userId), categories: clean });
}

export function toggleSaved(userId: string, event: EventSnapshot): Preferences {
  const prefs = readPreferences(userId);
  const exists = prefs.saved.some((e) => e.id === event.id);
  const saved = exists
    ? prefs.saved.filter((e) => e.id !== event.id)
    : [event, ...prefs.saved].slice(0, MAX_SAVED);
  return write(userId, { ...prefs, saved });
}

export function recordViewed(userId: string, event: EventSnapshot): Preferences {
  const prefs = readPreferences(userId);
  const recent = [event, ...prefs.recent.filter((e) => e.id !== event.id)].slice(0, MAX_RECENT);
  return write(userId, { ...prefs, recent });
}

export function clearPreferences(userId: string): void {
  try {
    window.localStorage.removeItem(keyFor(userId));
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function toSnapshot(event: EventSnapshot): EventSnapshot {
  const { id, eventCode, name, venue, category, startsAt, ticketPriceMinor } = event;
  return { id, eventCode, name, venue, category, startsAt, ticketPriceMinor };
}
