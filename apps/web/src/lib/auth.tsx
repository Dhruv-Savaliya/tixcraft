'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { LoginResponse, UserSummary } from '@tixcraft/contracts';

const SESSION_KEY = 'tixcraft.session';
export const UNAUTHORIZED_EVENT = 'tixcraft:unauthorized';

interface AuthContextValue {
  user: UserSummary | null;
  token: string | null;
  /** False until the stored session has been read on the client. */
  ready: boolean;
  setSession: (session: LoginResponse) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SESSION_CHANGED = 'tixcraft:session-changed';

function subscribe(onChange: () => void): () => void {
  window.addEventListener(SESSION_CHANGED, onChange);
  return () => window.removeEventListener(SESSION_CHANGED, onChange);
}

const noopSubscribe = () => () => undefined;

/** Token lives in sessionStorage (cleared with the tab); never in localStorage or logs. */
export function AuthProvider({ children }: { children: ReactNode }) {
  // The raw string is a stable snapshot; the server snapshot is null so SSR and hydration agree.
  const raw = useSyncExternalStore(
    subscribe,
    () => sessionStorage.getItem(SESSION_KEY),
    () => null,
  );
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  const session = useMemo<LoginResponse | null>(() => {
    try {
      return raw ? (JSON.parse(raw) as LoginResponse) : null;
    } catch {
      return null;
    }
  }, [raw]);

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new Event(SESSION_CHANGED));
  }, []);

  const setSession = useCallback((next: LoginResponse) => {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SESSION_CHANGED));
  }, []);

  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.accessToken ?? null,
      ready,
      setSession,
      logout,
    }),
    [session, ready, setSession, logout],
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
