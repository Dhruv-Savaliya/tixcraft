import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BookingResponse } from '@tixcraft/contracts';
import { BookingList } from '@/features/bookings/booking-list';
import { buildIcs, icsFileName } from '@/lib/calendar';
import { json, renderApp, sampleBooking, seedSession } from './helpers';

const future = '2099-06-01T13:30:00.000Z';

describe('buildIcs', () => {
  const booking = sampleBooking({
    id: 'b1-uuid',
    event: {
      id: 'e1',
      eventCode: 'TC-1',
      name: 'Tech, Conf; 2099',
      venue: 'Hall A\nPune',
      startsAt: future,
    },
  }) as BookingResponse;
  const ics = buildIcs(booking);

  it('is a valid calendar with CRLF line endings', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics.split('\r\n').every((l) => !l.includes('\n'))).toBe(true);
  });

  it('uses the booking id as a stable UID and the start time in UTC', () => {
    expect(ics).toContain('UID:b1-uuid@tixcraft');
    expect(ics).toContain('DTSTART:20990601T133000Z');
  });

  it('escapes commas, semicolons and newlines in text fields', () => {
    expect(ics).toContain('SUMMARY:Tech\\, Conf\; 2099');
    expect(ics).toContain('LOCATION:Hall A\\nPune');
  });

  it('names the file after the event code', () => {
    expect(icsFileName(booking)).toBe('tixcraft-TC-1.ics');
  });
});

describe('booking actions', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  const upcoming = () =>
    sampleBooking({ id: 'ref-123', event: { ...sampleBooking().event!, startsAt: future } });

  it('copies the booking reference and confirms it', async () => {
    vi.mocked(fetch).mockResolvedValue(json([upcoming()]));
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    renderApp(<BookingList />);

    await user.click(await screen.findByRole('button', { name: /copy booking reference/i }));

    expect(write).toHaveBeenCalledWith('ref-123');
    expect(await screen.findByRole('status')).toHaveTextContent(/copied/i);
  });

  it('downloads an .ics file for an upcoming confirmed booking', async () => {
    vi.mocked(fetch).mockResolvedValue(json([upcoming()]));
    const createObjectURL = vi.fn(() => 'blob:x');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: revoke }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = userEvent.setup();
    renderApp(<BookingList />);

    await user.click(await screen.findByRole('button', { name: /add to calendar/i }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = (createObjectURL.mock.calls[0] as unknown as [Blob])[0];
    expect(blob.type).toMatch(/text\/calendar/);
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it('offers no calendar export for cancelled or past bookings', async () => {
    vi.mocked(fetch).mockResolvedValue(
      json([
        sampleBooking({
          id: 'c1',
          status: 'CANCELLED',
          event: { ...sampleBooking().event!, startsAt: future },
        }),
        sampleBooking({
          id: 'p1',
          event: { ...sampleBooking().event!, startsAt: '2020-01-01T00:00:00.000Z' },
        }),
      ]),
    );
    renderApp(<BookingList />);
    await screen.findAllByText('Tech Conference');
    expect(screen.queryByRole('button', { name: /add to calendar/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /copy booking reference/i })).toHaveLength(2);
  });
});
