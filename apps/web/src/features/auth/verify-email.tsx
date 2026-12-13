'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { verifyEmail } from '@/services/auth';
import { AuthLayout } from './auth-layout';

const linkButton =
  'inline-flex min-h-10 items-center justify-center rounded-lg bg-[var(--tix-primary)] px-4 py-2 text-sm font-medium text-[var(--tix-on-primary)] hover:bg-[var(--tix-primary-hover)]';

/**
 * The link only opens this page. Verification happens when the person presses the button (a POST),
 * so mail scanners and link previews that fetch the URL cannot use up the single-use token.
 */
export function VerifyEmail() {
  const token = useSearchParams().get('token');
  const { user } = useAuth();
  const mutation = useMutation({ mutationFn: () => verifyEmail(token ?? '') });

  if (mutation.isSuccess) {
    return (
      <AuthLayout title="Email verified" intro="Thanks. Your email address is confirmed.">
        {user ? (
          <Link href="/events" className={linkButton}>
            Browse events
          </Link>
        ) : (
          <Link href="/login" className={linkButton}>
            Log in
          </Link>
        )}
      </AuthLayout>
    );
  }

  const problem = !token
    ? 'This link is not valid. Request a new one.'
    : mutation.isError
      ? errorMessage(mutation.error)
      : null;

  return (
    <AuthLayout title="Verify your email" intro="One tap to confirm this address for your account.">
      <div className="space-y-4">
        {problem && (
          <p
            role="alert"
            className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
          >
            {problem}
          </p>
        )}
        {token && !mutation.isError && (
          <Button
            className="w-full"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Confirming…' : 'Confirm email'}
          </Button>
        )}
        {(!token || mutation.isError) && (
          <p className="text-sm text-[var(--tix-muted)]">
            Log in and open your account page to get a fresh verification link, or{' '}
            <Link href="/login" className="font-medium text-[var(--tix-primary-text)] underline">
              log in
            </Link>
            .
          </p>
        )}
      </div>
    </AuthLayout>
  );
}
