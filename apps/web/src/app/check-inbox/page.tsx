import { Suspense } from 'react';
import { CheckInbox } from '@/features/auth/check-inbox';

export default function Page() {
  return (
    <Suspense>
      <CheckInbox />
    </Suspense>
  );
}
