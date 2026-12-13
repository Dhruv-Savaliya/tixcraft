import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { LoginResponse, UserSummary } from '@tixcraft/contracts';
import { AuthProvider } from '@/lib/auth';

export { push, pathname, search } from './router-mock';

let seeded: LoginResponse | null = null;

/** Pre-seeds the in-memory session so tests skip the on-load /auth/refresh call. */
export function seedSession(
  role: 'CUSTOMER' | 'ADMIN' | null,
  name: string | null = null,
  flags: Partial<Pick<UserSummary, 'emailVerified' | 'hasPassword' | 'googleLinked'>> = {},
) {
  seeded = role
    ? {
        accessToken: 'tok-123',
        user: {
          id: 'u1',
          email: 'u@example.com',
          role,
          name,
          emailVerified: true,
          hasPassword: true,
          googleLinked: false,
          ...flags,
        },
      }
    : null;
}

export function renderApp(ui: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider initialSession={seeded}>{ui}</AuthProvider>
    </QueryClientProvider>,
  );
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/** A list response whose X-Next-Cursor header says another page exists. */
export const jsonPage = (body: unknown, nextCursor?: string) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      ...(nextCursor && { 'X-Next-Cursor': nextCursor }),
    },
  });

export const apiError = (statusCode: number, code: string, message: string) =>
  json({ statusCode, code, message }, statusCode);

export const sampleEvent = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  eventCode: 'EVT-001',
  name: 'Tech Conference',
  venue: 'Ahmedabad',
  category: 'conference',
  startsAt: '2099-01-15T12:00:00.000Z',
  ticketPriceMinor: 50000,
  seatsAvailable: 10,
  ...over,
});

export const sampleBooking = (over: Record<string, unknown> = {}) => ({
  id: 'b1',
  userId: 'u1',
  eventId: 'e1',
  ticketCount: 2,
  totalPriceMinor: 100000,
  bookedAt: '2026-12-11T08:00:00.000Z',
  status: 'CONFIRMED',
  cancelledAt: null,
  event: {
    id: 'e1',
    eventCode: 'EVT-001',
    name: 'Tech Conference',
    venue: 'Ahmedabad',
    startsAt: '2099-01-15T12:00:00.000Z',
  },
  ...over,
});
