'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { errorMessage } from '@/lib/authed-request';
import { register } from '@/services/auth';

export function RegisterForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string>();

  const mutation = useMutation({
    mutationFn: () => register(email, password),
    onSuccess: () => router.push('/login?registered=1'),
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
    <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-4" noValidate>
      <h1 className="text-3xl font-bold tracking-tight">Create account</h1>
      {mutation.isError && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-[#B91C1C]">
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
      <Field
        label="Password"
        type="password"
        autoComplete="new-password"
        error={passwordError}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Button type="submit" className="w-full" disabled={mutation.isPending}>
        {mutation.isPending ? 'Creating…' : 'Create account'}
      </Button>
      <p className="text-sm text-[var(--tix-muted)]">
        Already registered?{' '}
        <Link href="/login" className="font-medium text-[#6D28D9] underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
