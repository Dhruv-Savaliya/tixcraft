import { ApiClientError, apiRequest, apiRequestPage, type Page } from './api-client';
import { UNAUTHORIZED_EVENT } from './auth';

/** Authenticated API call; an expired/invalid token (401) clears the session app-wide. */
export function authedRequest<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  return withAuth(token, (headers) => {
    const merged = new Headers(init.headers);
    headers.forEach((value, key) => merged.set(key, value));
    return apiRequest<T>(path, { ...init, headers: merged });
  });
}

async function withAuth<T>(token: string, call: (headers: Headers) => Promise<T>): Promise<T> {
  const headers = new Headers({ Authorization: `Bearer ${token}` });
  try {
    return await call(headers);
  } catch (error) {
    if (error instanceof ApiClientError && error.statusCode === 401) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw error;
  }
}

/** Authenticated list call: returns one server-side page plus its next cursor. */
export function authedPage<T>(token: string, path: string): Promise<Page<T>> {
  return withAuth(token, (headers) => apiRequestPage<T>(path, { headers }));
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
