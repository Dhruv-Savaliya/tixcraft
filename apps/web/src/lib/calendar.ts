import type { BookingResponse } from '@tixcraft/contracts';

const escapeText = (v: string) =>
  v.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** 2099-06-01T13:30:00.000Z -> 20990601T133000Z */
const toIcsUtc = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '');

/**
 * Builds a one-event iCalendar file. The API stores only a start time, so no
 * end time is written (calendars treat that as a point in time) rather than
 * guessing a duration.
 */
export function buildIcs(booking: BookingResponse): string {
  const event = booking.event;
  if (!event) throw new Error('Booking has no event details');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tixcraft//Bookings//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@tixcraft`,
    `DTSTAMP:${toIcsUtc(booking.bookedAt)}`,
    `DTSTART:${toIcsUtc(event.startsAt)}`,
    `SUMMARY:${escapeText(event.name)}`,
    `LOCATION:${escapeText(event.venue)}`,
    `DESCRIPTION:${escapeText(`${booking.ticketCount} ticket(s). Booking reference ${booking.id}`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n') + '\r\n';
}

export const icsFileName = (booking: BookingResponse) =>
  `tixcraft-${booking.event?.eventCode ?? booking.id}.ics`;

export function downloadIcs(booking: BookingResponse): void {
  const blob = new Blob([buildIcs(booking)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = icsFileName(booking);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
