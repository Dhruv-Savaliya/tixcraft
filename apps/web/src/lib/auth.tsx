'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { LoginResponse, UserSummary } from '@tixcraft/contracts';
import { logoutSession, refreshSession } from '@/services/auth';
import { ApiClientError } from './api-client';

export const UNAUTHORIZED_EVENT = 'tixcraft:unauthorized';

/** Refresh this long before the access token expires. */
const REFRESH_MARGIN_MS = 60_000;

interface AuthContextValue {
  user: UserSummary | null;
  token: string | null;
  /** False until the on-load session restore (POST /auth/refresh) has settled. */
  ready: boolean;
  setSession: (session: LoginResponse) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function expiryMs(token: string): number | null {
  try {
    const payload = JSON.parse(
      atob((token.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/')),
    );
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * The access token lives only in memory (not web storage, so XSS cannot read it). The session
 * survives reloads through the HttpOnly refresh cookie, which is exchanged for a new token.
 * `initialSession`: undefined = restore from the cookie, null/value = already known (tests).
 */
export function AuthProvider({
  children,
  initialSession,
}: {
  children: ReactNode;
  initialSession?: LoginResponse | null;
}) {
  const [session, setSession] = useState<LoginResponse | null>(initialSession ?? null);
  const [ready, setReady] = useState(initialSession !== undefined);

  useEffect(() => {
    if (initialSession !== undefined) {
      return;
    }
    refreshSession()
      .then(setSession)
      .catch(() => setSession(null))
      .finally(() => setReady(true));
  }, [initialSession]);

  // Renew shortly before expiry so requests rarely meet an expired token.
  const accessToken = session?.accessToken ?? null;
  useEffect(() => {
    const expiresAt = accessToken ? expiryMs(accessToken) : null;
    if (expiresAt === null) {
      return;
    }
    const timer = setTimeout(
      () => {
        refreshSession()
          .then(setSession)
          .catch((error: unknown) => {
            // Only an auth failure ends the session; a network blip keeps it until the next 401.
            if (error instanceof ApiClientError && error.statusCode === 401) {
              setSession(null);
            }
          });
      },
      Math.max(expiresAt - REFRESH_MARGIN_MS - Date.now(), 0),
    );
    return () => clearTimeout(timer);
  }, [accessToken]);

  const logout = useCallback(() => {
    setSession(null);
    logoutSession().catch(() => undefined); // best effort: the cookie is also cleared server-side
  }, []);

  const unauthorized = useCallback(() => setSession(null), []);
  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, unauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, unauthorized);
  }, [unauthorized]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: accessToken,
      ready,
      setSession,
      logout,
    }),
    [session, accessToken, ready, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

/** Redirects to /login once we know there is no session (401s clear the session too). */
export function useRequireAuth(): AuthContextValue {
  const auth = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (auth.ready && !auth.token) {
      router.push('/login');
    }
  }, [auth.ready, auth.token, router]);
  return auth;
}
