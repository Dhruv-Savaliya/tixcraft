import type { LoginResponse, UserSummary } from '@tixcraft/contracts';
import { apiRequest } from '@/lib/api-client';
import { authedRequest } from '@/lib/authed-request';

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export const login = (email: string, password: string) =>
  apiRequest<LoginResponse>('/auth/login', json({ email, password }));

export const register = (email: string, password: string) =>
  apiRequest<UserSummary>('/auth/register', json({ email, password }));

let inflightRefresh: Promise<LoginResponse> | null = null;

/**
 * Single-flight: a refresh token is single-use, so two concurrent refreshes (React StrictMode,
 * timer + page load) must share one request or the server would treat the second as token reuse.
 */
export function refreshSession(): Promise<LoginResponse> {
  inflightRefresh ??= apiRequest<LoginResponse>('/auth/refresh', { method: 'POST' }).finally(() => {
    inflightRefresh = null;
  });
  return inflightRefresh;
}

export const logoutSession = () => apiRequest<void>('/auth/logout', { method: 'POST' });

export const changePassword = (token: string, currentPassword: string, newPassword: string) =>
  authedRequest<LoginResponse>(
    token,
    '/auth/change-password',
    json({ currentPassword, newPassword }),
  );

export const updateProfile = (token: string, name: string) =>
  authedRequest<UserSummary>(token, '/auth/me', {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });

export const verifyEmail = (token: string) =>
  apiRequest<{ verified: true }>('/auth/verify-email', json({ token }));

export const resendVerification = (email: string) =>
  apiRequest<{ message: string }>('/auth/resend-verification', json({ email }));

export const forgotPassword = (email: string) =>
  apiRequest<{ message: string }>('/auth/forgot-password', json({ email }));

export const resetPassword = (token: string, newPassword: string) =>
  apiRequest<{ message: string }>('/auth/reset-password', json({ token, newPassword }));

/** Asks the API for the Google consent URL that attaches Google to the signed-in account. */
export const startGoogleLink = (token: string) =>
  authedRequest<{ url: string }>(token, '/auth/google/link', { method: 'POST' });
