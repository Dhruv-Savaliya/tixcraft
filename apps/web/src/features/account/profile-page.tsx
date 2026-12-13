'use client';

import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { usePreferences } from '@/hooks/use-preferences';
import { useRequireAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import {
  changePassword,
  resendVerification,
  startGoogleLink,
  updateProfile,
} from '@/services/auth';

const MIN_PASSWORD = 8;

export function ProfilePage() {
  const { user, token, setSession } = useRequireAuth();
  const preferences = usePreferences();
  const interests = preferences.prefs.categories.length;
  const saved = preferences.prefs.saved.length;
  // undefined = not edited: show the saved name, which may arrive after the session is restored.
  const [draftName, setDraftName] = useState<string>();
  const name = draftName ?? user?.name ?? '';
  const [nameSaved, setNameSaved] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [problem, setProblem] = useState<string>();
  const [done, setDone] = useState(false);

  const mutation = useMutation({
    mutationFn: () => changePassword(token ?? '', current, next),
    onSuccess: (session) => {
      // The server revoked every old session and issued a fresh one for this device.
      setSession(session);
      setCurrent('');
      setNext('');
      setConfirm('');
      setDone(true);
    },
  });

  const resend = useMutation({ mutationFn: () => resendVerification(user?.email ?? '') });
  const linkGoogle = useMutation({
    mutationFn: () => startGoogleLink(token ?? ''),
    onSuccess: ({ url }) => window.location.assign(url),
  });

  const saveName = useMutation({
    mutationFn: () => updateProfile(token ?? '', name),
    onSuccess: (updated) => {
      if (token) setSession({ accessToken: token, user: updated });
      setDraftName(undefined);
      setNameSaved(true);
    },
  });

  function onSaveName(event: FormEvent) {
    event.preventDefault();
    setNameSaved(false);
    saveName.mutate();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setDone(false);
    if (next.length < MIN_PASSWORD) {
      setProblem(`New password must be at least ${MIN_PASSWORD} characters.`);
      return;
    }
    if (next !== confirm) {
      setProblem('The new passwords do not match.');
      return;
    }
    setProblem(undefined);
    mutation.mutate();
  }

  if (!user) return null;

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <header className="space-y-1">
        <h1 className="text-4xl font-semibold">Your account</h1>
        <p className="text-[var(--tix-muted)]">Details of the account you are signed in with.</p>
      </header>

      <dl className="divide-y divide-[var(--tix-border)] rounded-xl border border-[var(--tix-border)] bg-[var(--tix-surface)]">
        <div className="flex flex-wrap justify-between gap-2 px-5 py-4">
          <dt className="text-[var(--tix-muted)]">Email</dt>
          <dd className="font-medium break-all">{user.email}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-2 px-5 py-4">
          <dt className="text-[var(--tix-muted)]">Account type</dt>
          <dd className="font-medium">{user.role === 'ADMIN' ? 'Administrator' : 'Customer'}</dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
          <dt className="text-[var(--tix-muted)]">Email status</dt>
          <dd className="flex flex-wrap items-center gap-3 font-medium">
            {user.emailVerified ? (
              'Verified'
            ) : (
              <>
                <span>Not verified</span>
                <Button
                  variant="secondary"
                  disabled={resend.isPending || resend.isSuccess}
                  onClick={() => resend.mutate()}
                >
                  {resend.isSuccess ? 'Link sent if due' : 'Send verification email'}
                </Button>
              </>
            )}
          </dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
          <dt className="text-[var(--tix-muted)]">Google sign-in</dt>
          <dd className="flex flex-wrap items-center gap-3 font-medium">
            {user.googleLinked ? (
              'Linked'
            ) : (
              <Button
                variant="secondary"
                disabled={linkGoogle.isPending}
                onClick={() => linkGoogle.mutate()}
              >
                Link Google account
              </Button>
            )}
          </dd>
        </div>
      </dl>

      <form onSubmit={onSaveName} noValidate aria-label="Name settings" className="space-y-4">
        <h2 className="text-2xl font-semibold">Display name</h2>
        {saveName.isError && (
          <p
            role="alert"
            className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
          >
            {errorMessage(saveName.error)}
          </p>
        )}
        {nameSaved && (
          <p
            role="status"
            className="rounded-lg bg-[var(--tix-tint)] p-3 text-sm font-medium text-[var(--tix-success)]"
          >
            Name saved.
          </p>
        )}
        <Field
          label="Display name"
          autoComplete="name"
          maxLength={80}
          value={name}
          onChange={(e) => setDraftName(e.target.value)}
        />
        <Button type="submit" disabled={saveName.isPending}>
          {saveName.isPending ? 'Saving…' : 'Save name'}
        </Button>
      </form>

      <section aria-labelledby="personalisation" className="space-y-3">
        <h2 id="personalisation" className="text-2xl font-semibold">
          Personalisation
        </h2>
        <p className="text-sm text-[var(--tix-muted)]">
          Picks, saved and recently viewed events are stored in this browser only. Nothing is sent
          to our servers.
        </p>
        <p className="text-sm font-medium">
          {interests} {interests === 1 ? 'interest' : 'interests'} · {saved} saved{' '}
          {saved === 1 ? 'event' : 'events'}
        </p>
        <Button variant="secondary" onClick={preferences.reset}>
          Reset personalisation
        </Button>
      </section>

      {!user.hasPassword && (
        <p className="text-sm text-[var(--tix-muted)]">
          This account signs in with Google and has no password.
        </p>
      )}
      {user.hasPassword && (
        <form onSubmit={onSubmit} noValidate aria-label="Change password" className="space-y-4">
          <h2 className="text-2xl font-semibold">Change password</h2>
          <p className="text-sm text-[var(--tix-muted)]">
            Changing your password signs you out on all other devices.
          </p>
          {(problem || mutation.isError) && (
            <p
              role="alert"
              className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
            >
              {problem ?? errorMessage(mutation.error)}
            </p>
          )}
          {done && (
            <p
              role="status"
              className="rounded-lg bg-[var(--tix-tint)] p-3 text-sm font-medium text-[var(--tix-success)]"
            >
              Password updated. Other devices have been signed out.
            </p>
          )}
          <Field
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
          <Field
            label="New password"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
          <Field
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Updating…' : 'Change password'}
          </Button>
        </form>
      )}
    </div>
  );
}
