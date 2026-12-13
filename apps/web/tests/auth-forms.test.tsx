import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginForm } from '@/features/auth/login-form';
import { RegisterForm } from '@/features/auth/register-form';
import { apiError, json, push, renderApp, seedSession } from './helpers';

describe('auth forms', () => {
  beforeEach(() => {
    seedSession(null);
    push.mockClear();
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('logs in, stores the session and goes to /events', async () => {
    vi.mocked(fetch).mockResolvedValue(
      json({ accessToken: 'tok', user: { id: 'u1', email: 'a@b.co', role: 'CUSTOMER' } }),
    );
    const user = userEvent.setup();
    renderApp(<LoginForm />);

    await user.type(screen.getByLabelText(/email/i), 'a@b.co');
    await user.type(screen.getByLabelText(/password/i), 'Secret123!');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/events'));
    const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(String(url)).toMatch(/\/auth\/login$/);
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'a@b.co', password: 'Secret123!' });
    // The access token stays in memory: never in web storage where XSS could read it.
    expect(JSON.stringify({ ...sessionStorage, ...localStorage })).not.toContain('tok');
  });

  it('shows the generic API error and keeps the typed email', async () => {
    vi.mocked(fetch).mockResolvedValue(
      apiError(401, 'UNAUTHENTICATED', 'Invalid email or password'),
    );
    const user = userEvent.setup();
    renderApp(<LoginForm />);

    await user.type(screen.getByLabelText(/email/i), 'a@b.co');
    await user.type(screen.getByLabelText(/password/i), 'wrong-pass');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.getByLabelText(/email/i)).toHaveValue('a@b.co');
    expect(push).not.toHaveBeenCalled();
  });

  it('register validates the password length client-side without calling the API', async () => {
    const user = userEvent.setup();
    renderApp(<RegisterForm />);

    await user.type(screen.getByLabelText(/email/i), 'a@b.co');
    await user.type(screen.getByLabelText(/password/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('register creates the account then asks the user to check their inbox', async () => {
    vi.mocked(fetch).mockResolvedValue(json({ id: 'u1', email: 'a@b.co', role: 'CUSTOMER' }, 201));
    const user = userEvent.setup();
    renderApp(<RegisterForm />);

    await user.type(screen.getByLabelText(/email/i), 'a@b.co');
    await user.type(screen.getByLabelText(/password/i), 'Secret123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/check-inbox'));
  });

  it('register surfaces a duplicate email error from the API', async () => {
    vi.mocked(fetch).mockResolvedValue(
      apiError(409, 'DUPLICATE_EMAIL', 'An account with this email already exists'),
    );
    const user = userEvent.setup();
    renderApp(<RegisterForm />);
    await user.type(screen.getByLabelText(/email/i), 'a@b.co');
    await user.type(screen.getByLabelText(/password/i), 'Secret123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/i);
  });
});
