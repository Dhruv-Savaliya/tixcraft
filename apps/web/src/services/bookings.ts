import type { BookingResponse } from '@tixcraft/contracts';
import { authedPage, authedRequest } from '@/lib/authed-request';

export const BOOKINGS_PAGE_SIZE = 10;

export function listMyBookings(token: string, cursor?: string) {
  const params = new URLSearchParams({ limit: String(BOOKINGS_PAGE_SIZE) });
  if (cursor) {
    params.set('cursor', cursor);
  }
  return authedPage<BookingResponse>(token, `/bookings/me?${params.toString()}`);
}

export const cancelBooking = (token: string, id: string) =>
  authedRequest<BookingResponse>(token, `/bookings/${id}/cancel`, { method: 'POST' });
