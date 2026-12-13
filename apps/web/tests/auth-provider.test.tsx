import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '@/lib/auth';
import { apiError, json } from './helpers';

const user = { id: 'u1', email: 'a@b.co', role: 'CUSTOMER' as const };

/** Unsigned JWT-shaped token; the client only reads `exp` to schedule a refresh. */
function tokenExpiringIn(seconds: number): string {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds }));
  return `h.${payload}.s`;
}

function Probe() {
  const { user: current, ready, logout } = useAuth();
  return (
    <div>
      <p>{ready ? 'ready' : 'loading'}</p>
      <p>{current ? current.email : 'anonymous'}</p>
      <button onClick={logout}>out</button>
    </div>
  );
}

const callsTo = (path: string) =>
  vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith(path));

describe('AuthProvider session restore', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('restores the session on load by calling POST /auth/refresh with the cookie', async () => {
    vi.mocked(fetch).mockResolvedValue(json({ accessToken: tokenExpiringIn(900), user }));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(await screen.findByText('a@b.co')).toBeInTheDocument();
    const [url, init] = callsTo('/auth/refresh')[0] ?? [];
    expect(String(url)).toMatch(/\/auth\/refresh$/);
    expect(init?.method).toBe('POST');
    expect(init?.credentials).toBe('include');
    expect(JSON.stringify({ ...sessionStorage, ...localStorage })).not.toContain('a@b.co');
  });

  it('is anonymous but ready when there is no valid refresh cookie', async () => {
    vi.mocked(fetch).mockResolvedValue(apiError(401, 'UNAUTHENTICATED', 'Session expired'));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(await screen.findByText('ready')).toBeInTheDocument();
    expect(screen.getByText('anonymous')).toBeInTheDocument();
  });

  it('logout calls POST /auth/logout and clears the session even if the call fails', async () => {
    vi.mocked(fetch).mockImplementation((input) =>
      Promise.resolve(
        String(input).endsWith('/auth/logout')
          ? apiError(500, 'INTERNAL_ERROR', 'boom')
          : json({ accessToken: tokenExpiringIn(900), user }),
      ),
    );
    const actor = userEvent.setup();
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText('a@b.co');

    await actor.click(screen.getByRole('button', { name: 'out' }));

    await waitFor(() => expect(screen.getByText('anonymous')).toBeInTheDocument());
    expect(callsTo('/auth/logout')).toHaveLength(1);
    expect(callsTo('/auth/logout')[0]?.[1]?.credentials).toBe('include');
  });

  it('refreshes the access token one minute before it expires', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(fetch).mockResolvedValue(json({ accessToken: tokenExpiringIn(900), user }));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText('a@b.co');
    expect(callsTo('/auth/refresh')).toHaveLength(1);

    // The fake clock also ticks with real time (shouldAdvanceTime), so leave a generous margin on
    // both sides of the 840 s mark (900 s token minus the 60 s lead) to stay stable on slow CI.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(780_000);
    });
    expect(callsTo('/auth/refresh')).toHaveLength(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000);
    });
    expect(callsTo('/auth/refresh')).toHaveLength(2);
  });
});
