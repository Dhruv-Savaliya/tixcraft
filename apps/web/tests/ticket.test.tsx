import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BookingResponse } from '@tixcraft/contracts';
import { BookingList } from '@/features/bookings/booking-list';
import { TicketDialog } from '@/features/bookings/ticket-dialog';
import { json, renderApp, sampleBooking, seedSession } from './helpers';

const booking = sampleBooking({
  id: '7c1e4a9b-3d2f-4b6a-9e10-0a1b2c3d4e50',
  ticketCount: 3,
  totalPriceMinor: 150000,
}) as BookingResponse;

describe('TicketDialog', () => {
  it('shows the event, tickets, total and the unique booking reference', () => {
    render(<TicketDialog booking={booking} onClose={() => {}} />);

    const dialog = screen.getByRole('dialog', { name: /ticket/i });
    expect(within(dialog).getByText('Tech Conference')).toBeInTheDocument();
    expect(within(dialog).getByText(/ahmedabad/i)).toBeInTheDocument();
    expect(within(dialog).getByText('3 tickets')).toBeInTheDocument();
    expect(within(dialog).getByText('₹1,500.00')).toBeInTheDocument();
    expect(within(dialog).getByText('7c1e4a9b-3d2f-4b6a-9e10-0a1b2c3d4e50')).toBeInTheDocument();
    expect(within(dialog).getByText(/ist/i)).toBeInTheDocument();
  });

  it('prints through the browser print dialog', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<TicketDialog booking={booking} onClose={() => {}} />);

    await user.click(screen.getByRole('button', { name: /print ticket/i }));

    expect(print).toHaveBeenCalledTimes(1);
    print.mockRestore();
  });

  it('marks the ticket area so print styles show only the ticket', () => {
    render(<TicketDialog booking={booking} onClose={() => {}} />);
    expect(document.querySelector('[data-ticket-print]')).not.toBeNull();
  });
});

describe('Ticket access from My bookings', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('opens the ticket for a confirmed booking but offers none for a cancelled one', async () => {
    vi.mocked(fetch).mockImplementation(async () =>
      json([sampleBooking(), sampleBooking({ id: 'b2', status: 'CANCELLED' })]),
    );
    const user = userEvent.setup();
    renderApp(<BookingList />);
    await screen.findAllByText('Tech Conference');

    expect(screen.getAllByRole('button', { name: /view ticket/i })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /view ticket/i }));

    expect(screen.getByRole('dialog', { name: /ticket/i })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('TicketDialog trust details', () => {
  it('shows the booking status and a countdown to the real start time', () => {
    render(<TicketDialog booking={booking} onClose={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: /ticket/i });
    expect(within(dialog).getByText('Confirmed')).toBeInTheDocument();
    expect(within(dialog).getByText(/starts in/i)).toBeInTheDocument();
  });

  it('shows a cancelled booking as cancelled and without a countdown', () => {
    const cancelled = sampleBooking({ status: 'CANCELLED' }) as BookingResponse;
    render(<TicketDialog booking={cancelled} onClose={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: /ticket/i });
    expect(within(dialog).getByText('Cancelled')).toBeInTheDocument();
    expect(within(dialog).queryByText(/starts in/i)).not.toBeInTheDocument();
  });

  it('is honest that the reference is not a scannable admission code', () => {
    const { container } = render(<TicketDialog booking={booking} onClose={() => {}} />);
    expect(screen.getByText(/not a scannable entry code/i)).toBeInTheDocument();
    expect(container.querySelector('canvas, svg[data-qr]')).toBeNull();
  });
});
