import type { BookingResponse, EventResponse } from '@tixcraft/contracts';
import { apiRequestPage } from '@/lib/api-client';
import { authedPage, authedRequest } from '@/lib/authed-request';

export interface EventFilters {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPriceMinor?: number;
  maxPriceMinor?: number;
}

export interface EventDetails {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceMinor: number;
}

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body !== undefined && { body: JSON.stringify(body) }),
});

/** Page size for event grids (divisible by the 1/2/3-column layouts). */
export const EVENTS_PAGE_SIZE = 12;

export function listEvents(token: string, filters: EventFilters = {}, cursor?: string) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }
  params.set('limit', String(EVENTS_PAGE_SIZE));
  if (cursor) {
    params.set('cursor', cursor);
  }
  const hasFilters = [...params.keys()].some((key) => key !== 'limit' && key !== 'cursor');
  return authedPage<EventResponse>(
    token,
    `${hasFilters ? '/events/search' : '/events'}?${params.toString()}`,
  );
}

/** Visitor discovery: separate read-only endpoint, no token, presentation fields only. */
export function listPublicEvents(cursor?: string) {
  const params = new URLSearchParams({ limit: String(EVENTS_PAGE_SIZE) });
  if (cursor) params.set('cursor', cursor);
  return apiRequestPage<EventResponse>(`/public/events?${params.toString()}`);
}

export const createEvent = (token: string, body: EventDetails & { seatsAvailable: number }) =>
  authedRequest<EventResponse>(token, '/events', send('POST', body));

export const updateEvent = (token: string, id: string, body: EventDetails) =>
  authedRequest<EventResponse>(token, `/events/${id}`, send('PUT', body));

export const deleteEvent = (token: string, id: string) =>
  authedRequest<null>(token, `/events/${id}`, send('DELETE'));

export const addSeats = (token: string, id: string, seats: number) =>
  authedRequest<EventResponse>(token, `/events/${id}/add-seats`, send('POST', { seats }));

export const bookEvent = (token: string, id: string, tickets: number) =>
  authedRequest<BookingResponse>(token, `/events/${id}/book`, send('POST', { tickets }));
