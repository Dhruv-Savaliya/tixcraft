import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/lib/auth';
import { MainNav } from '@/components/layout/main-nav';
import { ProfilePage } from '@/features/account/profile-page';
import { apiError, json, push, renderApp, seedSession } from './helpers';

const calls = (fragment: string) =>
  vi.mocked(fetch).mock.calls.filter((c) => String(c[0]).includes(fragment));

async function fillPasswords(
  user: ReturnType<typeof userEvent.setup>,
  current: string,
  next: string,
  confirm: string,
) {
  await user.type(screen.getByLabelText('Current password'), current);
  await user.type(screen.getByLabelText('New password'), next);
  await user.type(screen.getByLabelText('Confirm new password'), confirm);
}

describe('ProfilePage', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    push.mockClear();
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the account email and role', () => {
    renderApp(<ProfilePage />);
    expect(screen.getByRole('heading', { level: 1, name: /your account/i })).toBeInTheDocument();
    expect(screen.getByText('u@example.com')).toBeInTheDocument();
    expect(screen.getByText('Customer')).toBeInTheDocument();
  });

  it('changes the password with the bearer token and confirms it', async () => {
    vi.mocked(fetch).mockResolvedValue(
      json({
        accessToken: 'tok-new',
        user: {
          id: 'u1',
          email: 'u@example.com',
          role: 'CUSTOMER',
          name: null,
          emailVerified: true,
          hasPassword: true,
          googleLinked: false,
        },
      }),
    );
    const user = userEvent.setup();
    renderApp(<ProfilePage />);

    await fillPasswords(user, 'Old-password-1', 'Brand-new-pass-1', 'Brand-new-pass-1');
    await user.click(screen.getByRole('button', { name: /change password/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/password updated/i);
    const [url, init] = calls('/auth/change-password')[0] ?? [];
    expect(String(url)).toMatch(/\/auth\/change-password$/);
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok-123');
    expect(JSON.parse(String(init?.body))).toEqual({
      currentPassword: 'Old-password-1',
      newPassword: 'Brand-new-pass-1',
    });
    expect(screen.getByLabelText('Current password')).toHaveValue('');
    expect(push).not.toHaveBeenCalled();
  });

  it('refuses a mismatched confirmation without calling the API', async () => {
    const user = userEvent.setup();
    renderApp(<ProfilePage />);

    await fillPasswords(user, 'Old-password-1', 'Brand-new-pass-1', 'Different-pass-2');
    await user.click(screen.getByRole('button', { name: /change password/i }));

    expect(await screen.findByText(/do not match/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refuses a new password shorter than 8 characters without calling the API', async () => {
    const user = userEvent.setup();
    renderApp(<ProfilePage />);

    await fillPasswords(user, 'Old-password-1', 'short', 'short');
    await user.click(screen.getByRole('button', { name: /change password/i }));

    expect(await screen.findByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows the API message for a wrong current password and keeps the user signed in', async () => {
    vi.mocked(fetch).mockResolvedValue(
      apiError(400, 'VALIDATION_ERROR', 'Current password is incorrect'),
    );
    const user = userEvent.setup();
    renderApp(<ProfilePage />);

    await fillPasswords(user, 'wrong-password', 'Brand-new-pass-1', 'Brand-new-pass-1');
    await user.click(screen.getByRole('button', { name: /change password/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Current password is incorrect');
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByText('u@example.com')).toBeInTheDocument();
  });

  it('ignores a second click while the request is in flight', async () => {
    let finish: (r: Response) => void = () => {};
    vi.mocked(fetch).mockImplementation(() => new Promise<Response>((r) => (finish = r)));
    const user = userEvent.setup();
    renderApp(<ProfilePage />);

    await fillPasswords(user, 'Old-password-1', 'Brand-new-pass-1', 'Brand-new-pass-1');
    const button = screen.getByRole('button', { name: /change password/i });
    await user.click(button);
    await waitFor(() => expect(button).toBeDisabled());
    await user.click(button);

    expect(calls('/auth/change-password')).toHaveLength(1);
    finish(
      json({ accessToken: 't', user: { id: 'u1', email: 'u@example.com', role: 'CUSTOMER' } }),
    );
  });
});

describe('ProfilePage display name', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('saves the name with the bearer token and confirms it', async () => {
    vi.mocked(fetch).mockImplementation(async () =>
      json({ id: 'u1', email: 'u@example.com', role: 'CUSTOMER', name: 'Asha Patel' }),
    );
    const user = userEvent.setup();
    renderApp(<ProfilePage />);

    await user.type(screen.getByLabelText('Display name'), 'Asha Patel');
    await user.click(screen.getByRole('button', { name: /save name/i }));

    expect(await screen.findByText(/name saved/i)).toBeInTheDocument();
    const [url, init] = calls('/auth/me')[0] ?? [];
    expect(String(url)).toMatch(/\/auth\/me$/);
    expect(init?.method).toBe('PATCH');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok-123');
    expect(JSON.parse(String(init?.body))).toEqual({ name: 'Asha Patel' });
    expect(screen.getByLabelText('Display name')).toHaveValue('Asha Patel');
  });

  it('starts with the saved name filled in', () => {
    vi.unstubAllGlobals();
    vi.stubGlobal('fetch', vi.fn());
    seedSession('CUSTOMER', 'Existing Name');
    renderApp(<ProfilePage />);
    expect(screen.getByLabelText('Display name')).toHaveValue('Existing Name');
  });

  it('shows the API message when saving fails', async () => {
    vi.mocked(fetch).mockImplementation(async () =>
      apiError(400, 'VALIDATION_ERROR', 'name must be shorter than or equal to 80 characters'),
    );
    const user = userEvent.setup();
    renderApp(<ProfilePage />);

    await user.type(screen.getByLabelText('Display name'), 'x');
    await user.click(screen.getByRole('button', { name: /save name/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/shorter than or equal to 80/);
  });
});

describe('ProfilePage after a page reload', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fills in the saved name once the session has been restored from the cookie', async () => {
    // No seeded session: the provider restores it from /auth/refresh, as it does after a reload.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json({
          accessToken: 'tok-restored',
          user: { id: 'u1', email: 'u@example.com', role: 'CUSTOMER', name: 'Saved Name' },
        }),
      ),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <ProfilePage />
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByLabelText('Display name')).toHaveValue('Saved Name'));
  });
});

describe('Account link in the main navigation', () => {
  it('appears for signed-in users and points to /profile', () => {
    seedSession('CUSTOMER');
    renderApp(<MainNav />);
    expect(screen.getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/profile');
  });
});

describe('ProfilePage personalisation', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows how many saved events and interests are kept and clears them on request', async () => {
    window.localStorage.setItem(
      'tixcraft:prefs:u1',
      JSON.stringify({ categories: ['music'], saved: [], recent: [] }),
    );
    const user = userEvent.setup();
    renderApp(<ProfilePage />);
    expect(screen.getByText(/1 interest/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /reset personalisation/i }));
    expect(window.localStorage.getItem('tixcraft:prefs:u1')).toBeNull();
    expect(await screen.findByText(/0 interests/i)).toBeInTheDocument();
  });
});

describe('verification and Google status on the account page', () => {
  beforeEach(() =>
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ message: 'ok', url: 'about:blank#g' })),
    ),
  );
  afterEach(() => vi.unstubAllGlobals());

  it('shows Verified for a verified account and no resend button', () => {
    seedSession('CUSTOMER');
    renderApp(<ProfilePage />);
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /send verification email/i })).toBeNull();
  });

  it('offers a verification email to an unverified account', async () => {
    seedSession('CUSTOMER', null, { emailVerified: false });
    const user = userEvent.setup();
    renderApp(<ProfilePage />);
    await user.click(screen.getByRole('button', { name: /send verification email/i }));
    await waitFor(() => expect(calls('/auth/resend-verification')).toHaveLength(1));
    expect(JSON.parse(String(calls('/auth/resend-verification')[0]?.[1]?.body))).toEqual({
      email: 'u@example.com',
    });
  });

  it('a Google-only account has no change-password form', () => {
    seedSession('CUSTOMER', null, { hasPassword: false, googleLinked: true });
    renderApp(<ProfilePage />);
    expect(screen.queryByRole('form', { name: 'Change password' })).toBeNull();
    expect(screen.getByText(/signs in with Google and has no password/i)).toBeInTheDocument();
    expect(screen.getByText('Linked')).toBeInTheDocument();
  });

  it('linking Google asks the API for the consent URL while signed in', async () => {
    seedSession('CUSTOMER');
    const user = userEvent.setup();
    renderApp(<ProfilePage />);
    await user.click(screen.getByRole('button', { name: /link google account/i }));
    await waitFor(() => expect(calls('/auth/google/link')).toHaveLength(1));
    expect(new Headers(calls('/auth/google/link')[0]?.[1]?.headers).get('Authorization')).toBe(
      'Bearer tok-123',
    );
  });
});
