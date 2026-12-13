'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PasswordField, PasswordRules } from '@/components/ui/password-field';
import { errorMessage } from '@/lib/authed-request';
import { register } from '@/services/auth';
import { AuthLayout } from './auth-layout';
import { GoogleButton, OrDivider } from './google-button';

export const PENDING_EMAIL_KEY = 'tix.pendingEmail';

export function RegisterForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string>();

  const mutation = useMutation({
    mutationFn: () => register(email, password),
    onSuccess: () => {
      // Only so the next page can show a masked address and offer "resend"; cleared there.
      window.sessionStorage.setItem(PENDING_EMAIL_KEY, email.trim().toLowerCase());
      router.push('/check-inbox');
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      setPasswordError('Password must be at least 8 characters');
      return;
    }
    setPasswordError(undefined);
    mutation.mutate();
  }

  return (
    <AuthLayout
      title="Create your account"
      intro="It takes a minute. Then you can reserve seats for upcoming events."
    >
      <div className="space-y-4">
        <GoogleButton label="Sign up with Google" />
        <OrDivider />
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
          <PasswordField
            label="Password"
            autoComplete="new-password"
            error={passwordError}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <PasswordRules value={password} />
          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating…' : 'Create account'}
          </Button>
        </form>
        <p className="text-sm text-[var(--tix-muted)]">
          Already registered?{' '}
          <Link
            href="/login"
            className="font-medium text-[var(--tix-primary-text)] underline underline-offset-4"
          >
            Log in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
