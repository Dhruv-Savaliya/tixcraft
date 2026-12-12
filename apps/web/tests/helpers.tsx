import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import { AuthProvider } from '@/lib/auth';

export const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: push }),
}));

export const SESSION_KEY = 'tixcraft.session';

export function seedSession(role: 'CUSTOMER' | 'ADMIN' | null) {
  sessionStorage.clear();
  if (role) {
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        accessToken: 'tok-123',
        user: { id: 'u1', email: 'u@example.com', role },
      }),
    );
  }
}

export function renderApp(ui: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{ui}</AuthProvider>
    </QueryClientProvider>,
  );
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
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
