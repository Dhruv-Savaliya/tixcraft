'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { login } from '@/services/auth';

export function LoginForm() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const mutation = useMutation({
    mutationFn: () => login(email, password),
    onSuccess: (session) => {
      setSession(session);
      router.push('/events');
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-4" noValidate>
      <h1 className="text-3xl font-bold tracking-tight">Log in</h1>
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
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Button type="submit" className="w-full" disabled={mutation.isPending}>
        {mutation.isPending ? 'Logging in…' : 'Log in'}
      </Button>
      <p className="text-sm text-[var(--tix-muted)]">
        New here?{' '}
        <Link href="/register" className="font-medium text-[#6D28D9] underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
