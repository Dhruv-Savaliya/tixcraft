'use client';

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { listEvents, listPublicEvents } from '@/services/events';

/** First page of real upcoming events for the landing page: public endpoint for guests. */
export function useUpcomingPreview() {
  const { token, ready } = useAuth();
  return useQuery({
    queryKey: ['home-upcoming', Boolean(token)],
    queryFn: () => (token ? listEvents(token) : listPublicEvents()),
    enabled: ready,
  });
}
