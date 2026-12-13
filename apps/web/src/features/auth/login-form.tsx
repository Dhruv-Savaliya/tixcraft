'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PasswordField } from '@/components/ui/password-field';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { safeReturnTo } from '@/lib/return-to';
import { login } from '@/services/auth';
import { AuthLayout } from './auth-layout';
import { loginErrorMessage } from './auth-messages';
import { GoogleButton, OrDivider } from './google-button';

const linkClass = 'font-medium text-[var(--tix-primary-text)] underline underline-offset-4';

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { setSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const oauthError = loginErrorMessage(params.get('error'));

  const mutation = useMutation({
    mutationFn: () => login(email, password),
    onSuccess: (session) => {
      setSession(session);
      router.push(safeReturnTo(params.get('returnTo')) ?? '/events');
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate();
  }

  const problem = mutation.isError ? errorMessage(mutation.error) : oauthError;

  return (
    <AuthLayout title="Welcome back" intro="Log in to book tickets and manage your reservations.">
      <div className="space-y-4">
        {params.get('reset') === '1' && (
          <p role="status" className="rounded-lg bg-[var(--tix-tint)] p-3 text-sm">
            Password updated. Log in with your new password.
          </p>
        )}
        <GoogleButton />
        <OrDivider />
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {problem && (
            <p
              role="alert"
              className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
            >
              {problem}
            </p>
          )}
          <Field
            label="Email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <PasswordField
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="text-right text-sm">
            <Link href="/forgot-password" className={linkClass}>
              Forgot password?
            </Link>
          </div>
          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? 'Logging in…' : 'Log in'}
          </Button>
        </form>
        <p className="text-sm text-[var(--tix-muted)]">
          New here?{' '}
          <Link href="/register" className={linkClass}>
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
