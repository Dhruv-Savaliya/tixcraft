import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HealthStatusCard } from '@/features/health/health-status-card';

function renderWithQuery(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('HealthStatusCard', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('displays loading skeleton while querying backend health', () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockImplementation(() => new Promise(() => {}));

    renderWithQuery(<HealthStatusCard />);

    expect(screen.getByText(/checking backend connectivity/i)).toBeInTheDocument();
  });

  it('displays connected API and database readiness status from actual responses', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        return new Response(JSON.stringify({ status: 'ok' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/health/ready')) {
        return new Response(JSON.stringify({ status: 'ok', database: 'up' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(null, { status: 404 });
    });

    renderWithQuery(<HealthStatusCard />);

    await waitFor(() => {
      expect(screen.getByText(/api online/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/database ready/i)).toBeInTheDocument();
    expect(screen.getAllByText(/"status": "ok"/i)).toHaveLength(2);
    expect(screen.getByText(/"database": "up"/i)).toBeInTheDocument();
  });

  it('shows API online and database unavailable when /health succeeds and /health/ready returns 503', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        return new Response(JSON.stringify({ status: 'ok' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          statusCode: 503,
          code: 'DATABASE_UNAVAILABLE',
          message: 'Database connection is unavailable',
        }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    });

    renderWithQuery(<HealthStatusCard />);

    await waitFor(() => {
      expect(screen.getByText(/api online/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/database unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/database connection is unavailable/i)).toBeInTheDocument();
  });

  it('renders an error alert and recovers when the user clicks retry', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.mocked(fetch);
    let attempt = 0;

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        attempt += 1;
        if (attempt === 1) {
          throw new TypeError('Failed to fetch');
        }
        return new Response(JSON.stringify({ status: 'ok' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ status: 'ok', database: 'up' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    renderWithQuery(<HealthStatusCard />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/unable to reach tixcraft api/i);

    await user.click(screen.getByRole('button', { name: /retry connection/i }));

    await waitFor(() => {
      expect(screen.getByText(/api online/i)).toBeInTheDocument();
    });
    expect(attempt).toBe(2);
  });
});
