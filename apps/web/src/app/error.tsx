'use client';

import { ErrorNotice } from '@/components/ui/error-notice';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorNotice
      title="Something went wrong in the frontend shell"
      message={error.message || 'An unexpected UI error occurred.'}
      onRetry={reset}
    />
  );
}
