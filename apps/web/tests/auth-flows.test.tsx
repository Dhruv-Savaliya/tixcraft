import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CheckInbox } from '@/features/auth/check-inbox';
import { ForgotPasswordForm } from '@/features/auth/forgot-password-form';
import { GoogleComplete } from '@/features/auth/google-complete';
import { LoginForm } from '@/features/auth/login-form';
import { RegisterForm } from '@/features/auth/register-form';
import { ResetPasswordForm } from '@/features/auth/reset-password-form';
import { VerifyEmail } from '@/features/auth/verify-email';
import { maskEmail } from '@/lib/mask-email';
import { apiError, json, push, renderApp, search, seedSession } from './helpers';

const calls = () => vi.mocked(fetch).mock.calls.map(([url]) => String(url));

beforeEach(() => {
  seedSession(null);
  push.mockClear();
  search.current = '';
  window.sessionStorage.clear();
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

describe('maskEmail', () => {
  it('keeps the first letter and the domain only', () => {
    expect(maskEmail('dhruv@example.com')).toBe('d••••@example.com');
    expect(maskEmail('a@b.co')).toBe('a•@b.co');
    expect(maskEmail('not-an-email')).toBe('your email');
  });
});

describe('registration', () => {
  it('goes to the check-your-inbox page and remembers the address for resending', async () => {
    vi.mocked(fetch).mockResolvedValue(json({ id: 'u1', email: 'a@b.co', role: 'CUSTOMER' }, 201));
    const user = userEvent.setup();
    renderApp(<RegisterForm />);
    await user.type(screen.getByLabelText(/email/i), 'a@b.co');
    await user.type(screen.getByLabelText(/^password/i), 'Secret123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/check-inbox'));
    expect(window.sessionStorage.getItem('tix.pendingEmail')).toBe('a@b.co');
  });

  it('shows the password requirements as the user types', async () => {
    const user = userEvent.setup();
    renderApp(<RegisterForm />);
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^password/i), 'Secret123!');
    expect(screen.getByText(/at least 8 characters/i).closest('li')).toHaveAttribute(
      'data-met',
      'true',
    );
  });
});

describe('password field', () => {
  it('can reveal and hide the password', async () => {
    const user = userEvent.setup();
    renderApp(<LoginForm />);
    const input = screen.getByLabelText(/^password/i);
    expect(input).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show' }));
    expect(input).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide' }));
    expect(input).toHaveAttribute('type', 'password');
  });
});

describe('login page', () => {
  it('offers Continue with Google as a plain link to the API (no tokens in the browser)', () => {
    renderApp(<LoginForm />);
    const link = screen.getByRole('link', { name: /continue with google/i });
    expect(link.getAttribute('href')).toMatch(/\/auth\/google$/);
    expect(screen.getByRole('link', { name: /forgot password/i })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it.each([
    ['GOOGLE_EMAIL_EXISTS', /already exists/i],
    ['GOOGLE_DENIED', /cancelled/i],
    ['GOOGLE_AUTH_FAILED', /google sign-in failed/i],
    ['SOMETHING_ELSE', /something went wrong/i],
  ])('explains the Google error %s', (code, text) => {
    search.current = `error=${code}`;
    renderApp(<LoginForm />);
    expect(screen.getByRole('alert')).toHaveTextContent(text);
  });

  it('confirms a finished password reset', () => {
    search.current = 'reset=1';
    renderApp(<LoginForm />);
    expect(screen.getByRole('status')).toHaveTextContent(/password updated/i);
  });
});

describe('check your inbox', () => {
  it('shows only a masked address and resends, then cools down', async () => {
    window.sessionStorage.setItem('tix.pendingEmail', 'dhruv@example.com');
    vi.mocked(fetch).mockResolvedValue(json({ message: 'ok' }));
    const user = userEvent.setup();
    renderApp(<CheckInbox />);
    expect(screen.getByText(/d••••@example\.com/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('dhruv@example.com');

    await user.click(screen.getByRole('button', { name: /resend/i }));
    await waitFor(() => expect(calls()[0]).toMatch(/\/auth\/resend-verification$/));
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0]?.[1]?.body))).toEqual({
      email: 'dhruv@example.com',
    });
    expect(await screen.findByRole('button', { name: /resend in \d+s/i })).toBeDisabled();
  });

  it('without a pending address it points back to sign in', () => {
    renderApp(<CheckInbox />);
    expect(screen.getByRole('link', { name: /log in/i })).toBeInTheDocument();
  });
});

describe('verify email page', () => {
  it('does nothing until the user confirms (a GET or page load must not consume the link)', async () => {
    search.current = 'token=' + 'a'.repeat(30);
    vi.mocked(fetch).mockResolvedValue(json({ verified: true }));
    const user = userEvent.setup();
    renderApp(<VerifyEmail />);
    expect(fetch).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /confirm email/i }));
    expect(await screen.findByRole('heading', { name: /email verified/i })).toBeInTheDocument();
    expect(calls()[0]).toMatch(/\/auth\/verify-email$/);
    expect(screen.getByRole('link', { name: /log in/i })).toBeInTheDocument();
  });

  it('sends a signed-in user to their events', async () => {
    seedSession('CUSTOMER');
    search.current = 'token=' + 'a'.repeat(30);
    vi.mocked(fetch).mockResolvedValue(json({ verified: true }));
    const user = userEvent.setup();
    renderApp(<VerifyEmail />);
    await user.click(screen.getByRole('button', { name: /confirm email/i }));
    expect(await screen.findByRole('link', { name: /browse events/i })).toHaveAttribute(
      'href',
      '/events',
    );
  });

  it.each([
    ['TOKEN_EXPIRED', 'This link has expired. Request a new one.'],
    ['TOKEN_USED', 'This link has already been used or replaced. Request a new one.'],
  ])('shows %s from the API', async (code, message) => {
    search.current = 'token=' + 'a'.repeat(30);
    vi.mocked(fetch).mockResolvedValue(apiError(400, code, message));
    const user = userEvent.setup();
    renderApp(<VerifyEmail />);
    await user.click(screen.getByRole('button', { name: /confirm email/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('a link without a token is reported as invalid, with no request', () => {
    renderApp(<VerifyEmail />);
    expect(screen.getByRole('alert')).toHaveTextContent(/not valid/i);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('forgot password', () => {
  it('shows the same neutral confirmation whatever the address', async () => {
    vi.mocked(fetch).mockResolvedValue(json({ message: 'x' }));
    const user = userEvent.setup();
    renderApp(<ForgotPasswordForm />);
    await user.type(screen.getByLabelText(/email/i), 'who@example.com');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/if that email has an account/i);
    expect(calls()[0]).toMatch(/\/auth\/forgot-password$/);
  });
});

describe('reset password', () => {
  const TOKEN = 'a'.repeat(30);
  beforeEach(() => {
    search.current = `token=${TOKEN}`;
  });

  it('checks the confirmation locally without calling the API', async () => {
    const user = userEvent.setup();
    renderApp(<ResetPasswordForm />);
    await user.type(screen.getByLabelText(/^new password/i), 'Brand-new-pass-1');
    await user.type(screen.getByLabelText(/confirm/i), 'different');
    await user.click(screen.getByRole('button', { name: /update password/i }));
    expect(await screen.findByText(/do not match/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sets the password and sends the user to log in', async () => {
    vi.mocked(fetch).mockResolvedValue(json({ message: 'ok' }));
    const user = userEvent.setup();
    renderApp(<ResetPasswordForm />);
    await user.type(screen.getByLabelText(/^new password/i), 'Brand-new-pass-1');
    await user.type(screen.getByLabelText(/confirm/i), 'Brand-new-pass-1');
    await user.click(screen.getByRole('button', { name: /update password/i }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/login?reset=1'));
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0]?.[1]?.body))).toEqual({
      token: TOKEN,
      newPassword: 'Brand-new-pass-1',
    });
  });

  it('shows an expired link with a way to ask for another', async () => {
    vi.mocked(fetch).mockResolvedValue(
      apiError(400, 'TOKEN_EXPIRED', 'This link has expired. Request a new one.'),
    );
    const user = userEvent.setup();
    renderApp(<ResetPasswordForm />);
    await user.type(screen.getByLabelText(/^new password/i), 'Brand-new-pass-1');
    await user.type(screen.getByLabelText(/confirm/i), 'Brand-new-pass-1');
    await user.click(screen.getByRole('button', { name: /update password/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/expired/i);
    expect(screen.getByRole('link', { name: /request a new link/i })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });
});

describe('google completion page', () => {
  it('restores the session from the cookie, then opens events', async () => {
    vi.mocked(fetch).mockResolvedValue(
      json({
        accessToken: 'tok',
        user: {
          id: 'u1',
          email: 'g@b.co',
          role: 'CUSTOMER',
          name: null,
          emailVerified: true,
          hasPassword: false,
          googleLinked: true,
        },
      }),
    );
    await act(async () => {
      renderApp(<GoogleComplete />);
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/events'));
    expect(calls()[0]).toMatch(/\/auth\/refresh$/);
  });

  it('shows an error with a way back when the session cannot be restored', async () => {
    vi.mocked(fetch).mockResolvedValue(
      apiError(401, 'UNAUTHENTICATED', 'Session expired. Please sign in again'),
    );
    await act(async () => {
      renderApp(<GoogleComplete />);
    });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to log in/i })).toHaveAttribute('href', '/login');
  });
});
