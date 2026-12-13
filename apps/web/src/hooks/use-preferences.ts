'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { useAuth } from '@/lib/auth';
import {
  CHANGE_EVENT,
  clearPreferences,
  parsePreferences,
  preferencesKey,
  recordViewed,
  setCategories,
  toSnapshot,
  toggleSaved,
  type EventSnapshot,
} from '@/lib/preferences';

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** The signed-in user's local preferences. Server render and first paint see them as empty. */
export function usePreferences() {
  const { user } = useAuth();
  const userId = user?.id;
  const raw = useSyncExternalStore(
    subscribe,
    () => (userId ? window.localStorage.getItem(preferencesKey(userId)) : null),
    () => null,
  );
  const prefs = useMemo(() => parsePreferences(raw), [raw]);

  return {
    prefs,
    setCategories: (categories: string[]) => userId && setCategories(userId, categories),
    toggleSaved: (event: EventSnapshot) => userId && toggleSaved(userId, toSnapshot(event)),
    recordViewed: (event: EventSnapshot) => userId && recordViewed(userId, toSnapshot(event)),
    reset: () => userId && clearPreferences(userId),
  };
}
