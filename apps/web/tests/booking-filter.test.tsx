import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingList } from '@/features/bookings/booking-list';
import { json, renderApp, sampleBooking, seedSession } from './helpers';

const urls = () => vi.mocked(fetch).mock.calls.map((c) => String(c[0]));

describe('Booking history status filter (server-side)', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => json([sampleBooking()])),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('offers All, Confirmed and Cancelled, starting on All without a status param', async () => {
    renderApp(<BookingList />);
    await screen.findAllByText('Tech Conference');

    const group = screen.getByRole('radiogroup', { name: /filter bookings/i });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Confirmed' })).not.toBeChecked();
    expect(urls().every((u) => !u.includes('status='))).toBe(true);
  });

  it('asks the server for the chosen status instead of filtering in the browser', async () => {
    const user = userEvent.setup();
    renderApp(<BookingList />);
    await screen.findAllByText('Tech Conference');

    await user.click(screen.getByRole('radio', { name: 'Cancelled' }));

    await waitFor(() => expect(urls().some((u) => u.includes('status=CANCELLED'))).toBe(true));
    expect(screen.getByRole('radio', { name: 'Cancelled' })).toBeChecked();
  });

  it('says which filter is empty instead of the first-booking message', async () => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockImplementation(async (input) =>
      String(input).includes('status=CANCELLED') ? json([]) : json([sampleBooking()]),
    );
    renderApp(<BookingList />);
    await screen.findAllByText('Tech Conference');

    await user.click(screen.getByRole('radio', { name: 'Cancelled' }));

    expect(await screen.findByText(/no cancelled bookings/i)).toBeInTheDocument();
    expect(screen.queryByText(/no bookings yet/i)).not.toBeInTheDocument();
  });
});
