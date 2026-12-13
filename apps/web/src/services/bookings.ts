import type { BookingResponse } from '@tixcraft/contracts';
import { authedPage, authedRequest } from '@/lib/authed-request';

export const BOOKINGS_PAGE_SIZE = 10;

export type BookingFilter = 'ALL' | 'CONFIRMED' | 'CANCELLED';

export function listMyBookings(token: string, cursor?: string, status: BookingFilter = 'ALL') {
  const params = new URLSearchParams({ limit: String(BOOKINGS_PAGE_SIZE) });
  if (status !== 'ALL') {
    params.set('status', status);
  }
  if (cursor) {
    params.set('cursor', cursor);
  }
  return authedPage<BookingResponse>(token, `/bookings/me?${params.toString()}`);
}

export const cancelBooking = (token: string, id: string) =>
  authedRequest<BookingResponse>(token, `/bookings/${id}/cancel`, { method: 'POST' });
