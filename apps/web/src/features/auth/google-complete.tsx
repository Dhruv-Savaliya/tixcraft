'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { refreshSession } from '@/services/auth';
import { AuthLayout } from './auth-layout';

/**
 * Landing page after Google. The API already set the HttpOnly refresh cookie; no token is ever in
 * the URL. We exchange the cookie for an in-memory access token, then open the app.
 */
export function GoogleComplete() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    refreshSession()
      .then((session) => {
        if (!live) return;
        setSession(session);
        router.push('/events');
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [router, setSession]);

  return (
    <AuthLayout
      title={failed ? 'Sign-in did not finish' : 'Signing you in'}
      intro={failed ? 'We could not start your session.' : 'Hold on while we finish with Google.'}
    >
      {failed ? (
        <div className="space-y-3">
          <p
            role="alert"
            className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
          >
            Google sign-in could not be completed. Please try again.
          </p>
          <Link
            href="/login"
            className="inline-block text-sm font-medium text-[var(--tix-primary-text)] underline underline-offset-4"
          >
            Back to log in
          </Link>
        </div>
      ) : (
        <p role="status" className="text-sm text-[var(--tix-muted)]">
          Signing in…
        </p>
      )}
    </AuthLayout>
  );
}
