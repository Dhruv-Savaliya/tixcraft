import type { ApiErrorResponse } from '@tixcraft/contracts';
import { getApiBaseUrl } from './env';

export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function apiRequest<TResponse>(
  path: string,
  init: RequestInit = {},
): Promise<TResponse> {
  return (await apiFetch<TResponse>(path, init)).body;
}

export interface Page<TItem> {
  items: TItem[];
  /** Opaque cursor for the next page; undefined on the last page. */
  nextCursor: string | undefined;
}

/** List endpoints return a plain array and put the next-page cursor in X-Next-Cursor. */
export async function apiRequestPage<TItem>(
  path: string,
  init: RequestInit = {},
): Promise<Page<TItem>> {
  const { body, headers } = await apiFetch<TItem[]>(path, init);
  return { items: body, nextCursor: headers.get('X-Next-Cursor') ?? undefined };
}

async function apiFetch<TResponse>(
  path: string,
  init: RequestInit,
): Promise<{ body: TResponse; headers: Headers }> {
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      cache: 'no-store',
      credentials: 'include', // sends the HttpOnly refresh cookie to the API origin
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Network request failed';
    throw new ApiClientError(0, 'NETWORK_ERROR', detail);
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const body = isJson ? ((await response.json()) as unknown) : null;

  if (!response.ok) {
    if (isApiErrorResponse(body)) {
      throw new ApiClientError(body.statusCode, body.code, body.message);
    }
    throw new ApiClientError(
      response.status,
      'HTTP_ERROR',
      `Request failed with status ${response.status}`,
    );
  }

  return { body: body as TResponse, headers: response.headers };
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate['statusCode'] === 'number' &&
    typeof candidate['code'] === 'string' &&
    typeof candidate['message'] === 'string'
  );
}
