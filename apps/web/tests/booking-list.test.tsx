import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingList } from '@/features/bookings/booking-list';
import { apiError, json, renderApp, sampleBooking, seedSession } from './helpers';

describe('BookingList', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows quantity, historic total, status and offers cancel only for eligible bookings', async () => {
    vi.mocked(fetch).mockResolvedValue(
      json([
        sampleBooking(),
        sampleBooking({ id: 'b2', status: 'CANCELLED', cancelledAt: '2026-12-11T09:00:00.000Z' }),
        sampleBooking({
          id: 'b3',
          event: { ...sampleBooking().event, startsAt: '2020-01-01T00:00:00.000Z' },
        }),
      ]),
    );
    renderApp(<BookingList />);

    expect(await screen.findAllByText('Tech Conference')).toHaveLength(3);
    expect(screen.getAllByText('₹1,000.00')).toHaveLength(3);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^cancel booking/i })).toHaveLength(1);
  });

  it('shows an empty state', async () => {
    vi.mocked(fetch).mockResolvedValue(json([]));
    renderApp(<BookingList />);
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });

  it('requires confirmation, cancels, and refreshes the list', async () => {
    let cancelled = false;
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input).endsWith('/cancel')) {
        expect(init?.method).toBe('POST');
        cancelled = true;
        return json(sampleBooking({ status: 'CANCELLED' }));
      }
      return json([sampleBooking(cancelled ? { status: 'CANCELLED' } : {})]);
    });
    const user = userEvent.setup();
    renderApp(<BookingList />);

    await user.click(await screen.findByRole('button', { name: /^cancel booking/i }));
    await user.click(await screen.findByRole('button', { name: /yes, cancel/i }));

    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
  });

  it('shows the API error when cancelling fails', async () => {
    vi.mocked(fetch).mockImplementation(async (input) =>
      String(input).endsWith('/cancel')
        ? apiError(409, 'EVENT_STARTED', 'Event has already started')
        : json([sampleBooking()]),
    );
    const user = userEvent.setup();
    renderApp(<BookingList />);
    await user.click(await screen.findByRole('button', { name: /^cancel booking/i }));
    await user.click(await screen.findByRole('button', { name: /yes, cancel/i }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Event has already started'),
    );
  });
});
