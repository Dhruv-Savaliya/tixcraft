'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { errorMessage } from '@/lib/authed-request';
import { forgotPassword } from '@/services/auth';
import { AuthLayout } from './auth-layout';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const mutation = useMutation({ mutationFn: () => forgotPassword(email) });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate();
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      intro="Enter your email and we will send a link to choose a new one. It works for 15 minutes."
    >
      <div className="space-y-4">
        {mutation.isSuccess ? (
          <p role="status" className="rounded-lg bg-[var(--tix-tint)] p-3 text-sm">
            If that email has an account, a reset link is on its way. Check your spam folder too.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            {mutation.isError && (
              <p
                role="alert"
                className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
              >
                {errorMessage(mutation.error)}
              </p>
            )}
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? 'Sending…' : 'Send reset link'}
            </Button>
          </form>
        )}
        <Link
          href="/login"
          className="inline-block text-sm font-medium text-[var(--tix-primary-text)] underline underline-offset-4"
        >
          Back to log in
        </Link>
      </div>
    </AuthLayout>
  );
}
