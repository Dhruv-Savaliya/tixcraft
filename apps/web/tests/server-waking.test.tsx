import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ServerWakingNotice } from '@/components/layout/server-waking-notice';
import { apiRequest } from '@/lib/api-client';
import { SLOW_REQUEST_MS } from '@/lib/pending-requests';

describe('ServerWakingNotice (Render cold starts)', () => {
  let finish: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            finish = () =>
              resolve(
                new Response('{}', {
                  status: 200,
                  headers: { 'Content-Type': 'application/json' },
                }),
              );
          }),
      ),
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('stays hidden for quick requests', async () => {
    render(<ServerWakingNotice />);
    const request = apiRequest('/events');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SLOW_REQUEST_MS - 500);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    finish();
    await act(async () => {
      await request;
    });
  });

  it('appears when a request is still pending after a few seconds and disappears when it ends', async () => {
    render(<ServerWakingNotice />);
    const request = apiRequest('/events');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(SLOW_REQUEST_MS + 100);
    });
    expect(screen.getByRole('status')).toHaveTextContent(/waking up/i);

    finish();
    await act(async () => {
      await request;
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
