import type { BookingResponse } from '@tixcraft/contracts';
import { authedRequest } from '@/lib/authed-request';

export const listMyBookings = (token: string) =>
  authedRequest<BookingResponse[]>(token, '/bookings/me');

export const cancelBooking = (token: string, id: string) =>
  authedRequest<BookingResponse>(token, `/bookings/${id}/cancel`, { method: 'POST' });
