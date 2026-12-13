'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { PasswordField, PasswordRules } from '@/components/ui/password-field';
import { errorMessage } from '@/lib/authed-request';
import { resetPassword } from '@/services/auth';
import { AuthLayout } from './auth-layout';

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string>();

  const mutation = useMutation({
    mutationFn: () => resetPassword(token ?? '', password),
    onSuccess: () => router.push('/login?reset=1'),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) return setLocalError('Password must be at least 8 characters');
    if (password !== confirm) return setLocalError('The two passwords do not match');
    setLocalError(undefined);
    mutation.mutate();
  }

  const problem = !token
    ? 'This link is not valid. Request a new one.'
    : mutation.isError
      ? errorMessage(mutation.error)
      : null;

  return (
    <AuthLayout
      title="Choose a new password"
      intro="Pick something you do not use anywhere else. You will be signed out on every device."
    >
      <div className="space-y-4">
        {problem && (
          <div
            role="alert"
            className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
          >
            {problem}{' '}
            <Link href="/forgot-password" className="font-medium underline">
              Request a new link
            </Link>
          </div>
        )}
        {token && (
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <PasswordField
              label="New password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <PasswordRules value={password} />
            <PasswordField
              label="Confirm new password"
              autoComplete="new-password"
              error={localError}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? 'Updating…' : 'Update password'}
            </Button>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
