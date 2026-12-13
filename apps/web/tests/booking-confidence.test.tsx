import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingDialog } from '@/features/events/booking-dialog';
import { json, renderApp, sampleEvent, seedSession } from './helpers';

const bookCalls = () => vi.mocked(fetch).mock.calls.filter((c) => String(c[0]).endsWith('/book'));

describe('BookingDialog confidence', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  const open = () =>
    renderApp(<BookingDialog event={sampleEvent()} onClose={vi.fn()} onBooked={vi.fn()} />);

  it('shows everything the customer is agreeing to before confirming', () => {
    open();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Tech Conference')).toBeInTheDocument();
    expect(within(dialog).getByText(/ahmedabad/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/IST/)).toBeInTheDocument();
    expect(within(dialog).getByText(/₹500\.00 per ticket/)).toBeInTheDocument();
    expect(within(dialog).getByText(/10 seats left/)).toBeInTheDocument();
    expect(within(dialog).getByText(/starts in/i)).toBeInTheDocument();
    expect(
      within(dialog).getByText(/cancel any time before the event starts/i),
    ).toBeInTheDocument();
  });

  it('never claims seats are held', () => {
    open();
    expect(screen.getByRole('dialog').textContent).not.toMatch(
      /\bheld\b|\bhold\b|reserved for you/i,
    );
  });

  it('sends only one request when Confirm is pressed twice quickly', async () => {
    vi.mocked(fetch).mockImplementation(() => new Promise<Response>(() => {}));
    const user = userEvent.setup();
    open();
    const confirm = screen.getByRole('button', { name: /confirm booking/i });
    await user.dblClick(confirm);
    expect(bookCalls()).toHaveLength(1);
  });

  it('after a network failure says the outcome is unknown and does not offer a blind retry', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/may or may not have gone through/i);
    expect(within(alert).getByRole('link', { name: /my bookings/i })).toHaveAttribute(
      'href',
      '/bookings',
    );
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /confirm booking/i })).not.toBeInTheDocument(),
    );
    expect(bookCalls()).toHaveLength(1);
  });

  it('keeps retry available after a definite server rejection', async () => {
    vi.mocked(fetch).mockResolvedValue(
      json(
        { statusCode: 409, code: 'INSUFFICIENT_SEATS', message: 'Not enough seats available' },
        409,
      ),
    );
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not enough seats available');
    expect(screen.getByRole('button', { name: /confirm booking/i })).toBeEnabled();
  });
});
