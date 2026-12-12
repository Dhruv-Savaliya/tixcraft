import { ApiClientError, apiRequest } from './api-client';
import { UNAUTHORIZED_EVENT } from './auth';

/** Authenticated API call; an expired/invalid token (401) clears the session app-wide. */
export async function authedRequest<T>(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  try {
    return await apiRequest<T>(path, { ...init, headers });
  } catch (error) {
    if (error instanceof ApiClientError && error.statusCode === 401) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw error;
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
