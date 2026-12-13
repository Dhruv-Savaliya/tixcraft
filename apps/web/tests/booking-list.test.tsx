import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingList } from '@/features/bookings/booking-list';
import { apiError, json, jsonPage, renderApp, sampleBooking, seedSession } from './helpers';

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
    // 'Cancelled' is also a filter button; the status badge is the one inside a booking.
    expect(
      within(screen.getAllByRole('listitem')[1] as HTMLElement).getByText('Cancelled'),
    ).toBeInTheDocument();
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

    const item = (await screen.findAllByRole('listitem'))[0] as HTMLElement;
    expect(await within(item).findByText('Cancelled')).toBeInTheDocument();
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

  it('pages on the server: Load more sends the cursor and appends older bookings', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonPage([sampleBooking()], 'cur-b1'))
      .mockResolvedValueOnce(
        jsonPage([
          sampleBooking({ id: 'b9', event: { ...sampleBooking().event, name: 'Old Gig' } }),
        ]),
      );
    const user = userEvent.setup();
    renderApp(<BookingList />);
    await screen.findByText('Tech Conference');
    expect(new URL(String(vi.mocked(fetch).mock.calls[0]?.[0])).searchParams.get('limit')).toBe(
      '10',
    );

    await user.click(screen.getByRole('button', { name: /load more/i }));

    expect(await screen.findByText('Old Gig')).toBeInTheDocument();
    expect(screen.getByText('Tech Conference')).toBeInTheDocument();
    expect(String(vi.mocked(fetch).mock.calls[1]?.[0])).toContain('cursor=cur-b1');
    expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument();
  });

  it('describes a reservation, not a payment, and shows when a booking was cancelled', async () => {
    vi.mocked(fetch).mockResolvedValue(
      json([
        sampleBooking({ ticketCount: 1, totalPriceMinor: 50000 }),
        sampleBooking({
          id: 'b2',
          status: 'CANCELLED',
          cancelledAt: '2026-12-11T09:00:00.000Z',
        }),
      ]),
    );
    renderApp(<BookingList />);

    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0] as HTMLElement).getByText('1 ticket')).toBeInTheDocument();
    expect(within(items[0] as HTMLElement).getByText('Total at booking')).toBeInTheDocument();
    expect(screen.queryByText(/paid/i)).not.toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText(/cancelled on/i)).toBeInTheDocument();
    const cancelledRow = within(items[1] as HTMLElement);
    expect(
      cancelledRow.queryByRole('button', { name: /cancel booking|calendar/i }),
    ).not.toBeInTheDocument();
  });

  it('points to the events page from the empty state', async () => {
    vi.mocked(fetch).mockResolvedValue(json([]));
    renderApp(<BookingList />);
    expect(await screen.findByRole('link', { name: /browse events/i })).toHaveAttribute(
      'href',
      '/events',
    );
  });
});
