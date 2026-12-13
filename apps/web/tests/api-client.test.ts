import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, apiRequest, REQUEST_TIMEOUT_MS } from '@/lib/api-client';

describe('apiRequest failure handling', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('turns a failed fetch into a readable NETWORK_ERROR instead of the browser text', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await apiRequest('/events').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ statusCode: 0, code: 'NETWORK_ERROR' });
    expect((error as Error).message).toMatch(/can.?t reach the server/i);
    expect((error as Error).message).not.toMatch(/failed to fetch/i);
  });

  it('gives up after the timeout with a TIMEOUT error and aborts the request', async () => {
    vi.useFakeTimers();
    let aborted = false;
    vi.mocked(fetch).mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new DOMException('The operation was aborted.', 'AbortError'));
          });
        }),
    );

    const pending = apiRequest('/events').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1);
    const error = await pending;

    expect(aborted).toBe(true);
    expect(error).toMatchObject({ statusCode: 0, code: 'TIMEOUT' });
    expect((error as Error).message).toMatch(/took too long/i);
  });

  it('does not time out a request that answers in time', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await expect(apiRequest('/health')).resolves.toEqual({ ok: true });
  });
});
