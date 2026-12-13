import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventsBrowser } from '@/features/events/events-browser';
import { apiError, json, jsonPage, push, renderApp, sampleEvent, seedSession } from './helpers';

const urlOf = (call: unknown[]) => String(call[0]);
const callsTo = (fragment: string) =>
  vi.mocked(fetch).mock.calls.filter((c) => urlOf(c).includes(fragment));

describe('EventsBrowser', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    push.mockClear();
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lists upcoming events with price, seats and sends the bearer token', async () => {
    vi.mocked(fetch).mockResolvedValue(json([sampleEvent()]));
    renderApp(<EventsBrowser />);

    expect(await screen.findByText('Tech Conference')).toBeInTheDocument();
    expect(screen.getByText('EVT-001')).toBeInTheDocument();
    expect(screen.getByText('₹500.00')).toBeInTheDocument();
    expect(screen.getByText(/10 seats left/i)).toBeInTheDocument();
    const headers = new Headers(vi.mocked(fetch).mock.calls[0]?.[1]?.headers);
    expect(headers.get('Authorization')).toBe('Bearer tok-123');
  });

  it('shows an empty state when nothing matches', async () => {
    vi.mocked(fetch).mockResolvedValue(json([]));
    renderApp(<EventsBrowser />);
    expect(await screen.findByText(/no events found/i)).toBeInTheDocument();
  });

  it('searches with only the filled filters as query params', async () => {
    vi.mocked(fetch).mockResolvedValue(json([sampleEvent()]));
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await screen.findByText('Tech Conference');

    await user.type(screen.getByLabelText(/^name/i), 'tech');
    await user.type(screen.getByLabelText(/min price/i), '100');
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => expect(callsTo('/events/search')).toHaveLength(1));
    const url = new URL(urlOf(callsTo('/events/search')[0] ?? []));
    expect(url.searchParams.get('name')).toBe('tech');
    expect(url.searchParams.get('minPriceMinor')).toBe('10000'); // rupees -> paise
    expect(url.searchParams.has('venue')).toBe(false);
  });

  it('disables Book with a reason when sold out', async () => {
    vi.mocked(fetch).mockResolvedValue(json([sampleEvent({ seatsAvailable: 0 })]));
    renderApp(<EventsBrowser />);
    const button = await screen.findByRole('button', { name: /sold out/i });
    expect(button).toBeDisabled();
  });

  it('previews the total, books, and shows confirmation', async () => {
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input).endsWith('/book')) {
        expect(JSON.parse(String(init?.body))).toEqual({ tickets: 3 });
        return json(
          { id: 'b1', ticketCount: 3, totalPriceMinor: 150000, status: 'CONFIRMED' },
          201,
        );
      }
      return json([sampleEvent()]);
    });
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);

    await user.click(await screen.findByRole('button', { name: /^book/i }));
    const dialog = await screen.findByRole('dialog');
    const qty = within(dialog).getByLabelText(/tickets/i);
    await user.clear(qty);
    await user.type(qty, '3');
    expect(within(dialog).getByText('₹1,500.00')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
  });

  it('on a stock conflict shows the API error, never claims success, and refetches inventory', async () => {
    vi.mocked(fetch).mockImplementation(async (input) =>
      String(input).endsWith('/book')
        ? apiError(409, 'INSUFFICIENT_SEATS', 'Not enough seats available')
        : json([sampleEvent()]),
    );
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);

    await user.click(await screen.findByRole('button', { name: /^book/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Not enough seats available',
    );
    expect(screen.queryByText(/booking confirmed/i)).not.toBeInTheDocument();
    await waitFor(() =>
      expect(callsTo('/events').filter((c) => !urlOf(c).endsWith('/book')).length).toBeGreaterThan(
        1,
      ),
    );
  });

  it('rejects a fractional ticket quantity in the dialog without calling the API', async () => {
    vi.mocked(fetch).mockResolvedValue(json([sampleEvent()]));
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await user.click(await screen.findByRole('button', { name: /^book/i }));
    const dialog = await screen.findByRole('dialog');
    const qty = within(dialog).getByLabelText(/tickets/i);
    await user.clear(qty);
    await user.type(qty, '1.5');
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(await within(dialog).findByText(/whole number/i)).toBeInTheDocument();
    expect(callsTo('/book')).toHaveLength(0);
  });

  it('lets a guest browse public events, and Book offers log in or create account with a safe return path', async () => {
    seedSession(null);
    vi.mocked(fetch).mockImplementation(async (input) =>
      String(input).includes('/auth/refresh')
        ? apiError(401, 'UNAUTHENTICATED', 'x')
        : json([sampleEvent()]),
    );
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await user.click(await screen.findByRole('button', { name: 'Book Tech Conference' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('link', { name: 'Log in' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fevents%3Fbook%3De1',
    );
    expect(within(dialog).getByRole('link', { name: 'Create account' })).toHaveAttribute(
      'href',
      '/register?returnTo=%2Fevents%3Fbook%3De1',
    );
    const urls = vi.mocked(fetch).mock.calls.map((c) => String(c[0]));
    expect(urls.some((u) => u.includes('/public/events'))).toBe(true);
    expect(urls.some((u) => /\/events(\?|\/search)/.test(u) && !u.includes('/public/'))).toBe(
      false,
    );
    expect(push).not.toHaveBeenCalled();
  });

  it('pages on the server: Load more sends the cursor and appends the next page', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonPage([sampleEvent()], 'cur-1'))
      .mockResolvedValueOnce(
        jsonPage([sampleEvent({ id: 'e2', eventCode: 'EVT-002', name: 'Jazz Night' })]),
      );
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await screen.findByText('Tech Conference');
    const first = new URL(urlOf(vi.mocked(fetch).mock.calls[0] ?? []));
    expect(first.searchParams.get('limit')).toBe('12');
    expect(first.searchParams.get('cursor')).toBeNull();

    await user.click(screen.getByRole('button', { name: /load more/i }));

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument();
    expect(screen.getByText('Tech Conference')).toBeInTheDocument();
    const second = new URL(urlOf(vi.mocked(fetch).mock.calls[1] ?? []));
    expect(second.searchParams.get('cursor')).toBe('cur-1');
    expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument();
  });

  it('keeps filters when loading more and restarts from page one on a new search', async () => {
    vi.mocked(fetch).mockImplementation(async () => jsonPage([sampleEvent()], 'cur-1'));
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await screen.findByText('Tech Conference');
    await user.type(screen.getByLabelText(/^name/i), 'tech');
    await user.click(screen.getByRole('button', { name: /search/i }));
    await waitFor(() => expect(callsTo('/events/search')).toHaveLength(1));

    await user.click(await screen.findByRole('button', { name: /load more/i }));

    await waitFor(() => expect(callsTo('/events/search')).toHaveLength(2));
    const url = new URL(urlOf(callsTo('/events/search')[1] ?? []));
    expect(url.searchParams.get('name')).toBe('tech');
    expect(url.searchParams.get('cursor')).toBe('cur-1');
  });
});

describe('EventsBrowser loading layout', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reserves the list area with a busy placeholder while the session is still restoring', () => {
    seedSession(null);
    // The refresh request never settles, so the session stays unresolved.
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    const { container } = renderApp(<EventsBrowser />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});
