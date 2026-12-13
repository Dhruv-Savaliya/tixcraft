'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/authed-request';
import { maskEmail } from '@/lib/mask-email';
import { resendVerification } from '@/services/auth';
import { AuthLayout } from './auth-layout';
import { PENDING_EMAIL_KEY } from './register-form';

const COOLDOWN_SECONDS = 60;

export function CheckInbox() {
  // Read after hydration; the server render has no sessionStorage.
  const email = useSyncExternalStore(
    () => () => {},
    () => window.sessionStorage.getItem(PENDING_EMAIL_KEY),
    () => null,
  );
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const resend = useMutation({
    mutationFn: () => resendVerification(email ?? ''),
    onSuccess: () => setCooldown(COOLDOWN_SECONDS),
  });

  return (
    <AuthLayout
      title="Check your inbox"
      intro={
        email
          ? `We sent a verification link to ${maskEmail(email)}. It works for 30 minutes.`
          : 'If you just registered, a verification link is on its way. It works for 30 minutes.'
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-[var(--tix-muted)]">
          Can&apos;t find it? Check your spam folder, then ask for another link. You can already log
          in; verifying lets us email you booking confirmations.
        </p>
        {resend.isSuccess && (
          <p role="status" className="rounded-lg bg-[var(--tix-tint)] p-3 text-sm">
            If that account needs verification, a new link is on its way.
          </p>
        )}
        {resend.isError && (
          <p
            role="alert"
            className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
          >
            {errorMessage(resend.error)}
          </p>
        )}
        {email && (
          <Button
            variant="secondary"
            className="w-full"
            disabled={resend.isPending || cooldown > 0}
            onClick={() => resend.mutate()}
          >
            {cooldown > 0
              ? `Resend in ${cooldown}s`
              : resend.isPending
                ? 'Sending…'
                : 'Resend verification email'}
          </Button>
        )}
        <Link
          href="/login"
          className="inline-block text-sm font-medium text-[var(--tix-primary-text)] underline underline-offset-4"
        >
          Continue to log in
        </Link>
      </div>
    </AuthLayout>
  );
}
