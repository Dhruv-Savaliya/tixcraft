import { Suspense } from 'react';
import { EventsBrowser } from '@/features/events/events-browser';

export default function Page() {
  return (
    <Suspense>
      <EventsBrowser />
    </Suspense>
  );
}
