import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminStats } from '@/features/admin/admin-stats';
import { apiError, json, renderApp, seedSession } from './helpers';

const stats = {
  events: { total: 7, upcoming: 4, soldOut: 1 },
  bookings: { confirmed: 5, cancelled: 2 },
  ticketsSold: 11,
  revenueMinor: 550000,
  customers: 12,
};

describe('AdminStats', () => {
  beforeEach(() => {
    seedSession('ADMIN');
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the numbers returned by the API, with revenue in INR', async () => {
    vi.mocked(fetch).mockResolvedValue(json(stats));
    renderApp(<AdminStats />);

    expect(await screen.findByText('₹5,500.00')).toBeInTheDocument();
    const region = screen.getByRole('region', { name: /overview/i });
    expect(region).toHaveTextContent('7');
    expect(region).toHaveTextContent('11');
    expect(region).toHaveTextContent('12');
    const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(String(url)).toMatch(/\/admin\/stats$/);
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok-123');
  });

  it('degrades to a quiet message when the statistics cannot be loaded', async () => {
    vi.mocked(fetch).mockResolvedValue(apiError(500, 'INTERNAL_ERROR', 'boom'));
    renderApp(<AdminStats />);

    expect(await screen.findByText(/statistics are unavailable/i)).toBeInTheDocument();
  });
});
