'use client';

import { Loader2 } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { hasSlowRequest, subscribeToSlowRequests } from '@/lib/pending-requests';

/** Render's free plan sleeps when idle; the first request after a quiet period can take a minute. */
export function ServerWakingNotice() {
  const slow = useSyncExternalStore(subscribeToSlowRequests, hasSlowRequest, () => false);
  if (!slow) return null;
  return (
    <p
      role="status"
      className="flex items-center justify-center gap-2 bg-[var(--tix-tint)] px-4 py-2 text-center text-sm text-[var(--tix-text)]"
    >
      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      Still working. The server may be waking up after a quiet period, which can take up to a
      minute.
    </p>
  );
}
