import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminEvents } from '@/features/admin/admin-events';
import { apiError, json, jsonPage, renderApp, sampleEvent, seedSession } from './helpers';

const posts = (suffix: string) =>
  vi
    .mocked(fetch)
    .mock.calls.filter((c) => c[1]?.method === 'POST' && String(c[0]).endsWith(suffix));

describe('AdminEvents', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it('shows access denied to customers and makes no API calls', () => {
    seedSession('CUSTOMER');
    renderApp(<AdminEvents />);
    expect(screen.getByText(/access denied/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('creates an event (rupees converted to paise) and shows duplicate-code errors inline', async () => {
    seedSession('ADMIN');
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (init?.method === 'POST' && String(input).endsWith('/events')) {
        return apiError(409, 'DUPLICATE_EVENT_CODE', 'An event with this code already exists');
      }
      return json([sampleEvent()]);
    });
    const user = userEvent.setup();
    renderApp(<AdminEvents />);
    await screen.findByText('Tech Conference');

    await user.click(screen.getByRole('button', { name: /new event/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/event code/i), 'EVT-001');
    await user.type(within(dialog).getByLabelText(/^name/i), 'Rock Night');
    await user.type(within(dialog).getByLabelText(/venue/i), 'Delhi');
    await user.type(within(dialog).getByLabelText(/category/i), 'music');
    await user.type(within(dialog).getByLabelText(/starts at/i), '2099-03-01T19:00');
    await user.type(within(dialog).getByLabelText(/price/i), '250.50');
    await user.type(within(dialog).getByLabelText(/seats/i), '40');
    await user.click(within(dialog).getByRole('button', { name: /save event/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already exists/i);
    const body = JSON.parse(String(posts('/events')[0]?.[1]?.body));
    expect(body).toMatchObject({
      eventCode: 'EVT-001',
      ticketPriceMinor: 25050,
      seatsAvailable: 40,
    });
    expect(within(dialog).getByLabelText(/^name/i)).toHaveValue('Rock Night'); // data preserved
  }, 20_000);

  it('adds seats via the dedicated form', async () => {
    seedSession('ADMIN');
    vi.mocked(fetch).mockImplementation(async (input) =>
      String(input).endsWith('/add-seats')
        ? json(sampleEvent({ seatsAvailable: 60 }))
        : json([sampleEvent()]),
    );
    const user = userEvent.setup();
    renderApp(<AdminEvents />);
    await screen.findByText('Tech Conference');

    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/seats to add/i), '50');
    await user.click(within(dialog).getByRole('button', { name: /^add seats$/i }));

    await waitFor(() => expect(posts('/e1/add-seats')).toHaveLength(1));
    expect(JSON.parse(String(posts('/e1/add-seats')[0]?.[1]?.body))).toEqual({ seats: 50 });
  });

  it('confirms before soft-deleting an event', async () => {
    seedSession('ADMIN');
    vi.mocked(fetch).mockImplementation(async (_input, init) =>
      init?.method === 'DELETE' ? new Response(null, { status: 204 }) : json([sampleEvent()]),
    );
    const user = userEvent.setup();
    renderApp(<AdminEvents />);
    await screen.findByText('Tech Conference');

    await user.click(screen.getByRole('button', { name: /^delete/i }));
    expect(screen.getByText(/booking history is preserved/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() =>
      expect(vi.mocked(fetch).mock.calls.some((c) => c[1]?.method === 'DELETE')).toBe(true),
    );
  });

  it('pages the admin list on the server with Load more', async () => {
    seedSession('ADMIN');
    // Routed by URL: the page also asks for /admin/stats, so call order is not fixed.
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/admin/stats')) return json({});
      return url.includes('cursor=cur-9')
        ? jsonPage([sampleEvent({ id: 'e2', eventCode: 'EVT-002', name: 'Jazz Night' })])
        : jsonPage([sampleEvent()], 'cur-9');
    });
    const user = userEvent.setup();
    renderApp(<AdminEvents />);
    await screen.findByText('Tech Conference');

    await user.click(screen.getByRole('button', { name: /load more/i }));

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument();
    expect(
      vi.mocked(fetch).mock.calls.some((call) => String(call[0]).includes('cursor=cur-9')),
    ).toBe(true);
  });

  it('flags low stock and sold-out events in the seats column', async () => {
    seedSession('ADMIN');
    vi.mocked(fetch).mockImplementation(async () =>
      json([
        sampleEvent({ id: 'e1', name: 'Plenty', seatsAvailable: 50 }),
        sampleEvent({ id: 'e2', name: 'Almost Gone', seatsAvailable: 3 }),
        sampleEvent({ id: 'e3', name: 'All Booked', seatsAvailable: 0 }),
      ]),
    );
    renderApp(<AdminEvents />);

    const rows = await screen.findAllByRole('row');
    const row = (name: string) => rows.find((r) => within(r).queryByText(name)) as HTMLElement;
    expect(within(row('Plenty')).queryByText(/low|sold out/i)).not.toBeInTheDocument();
    expect(within(row('Almost Gone')).getByText('Low')).toBeInTheDocument();
    expect(within(row('All Booked')).getByText('Sold out')).toBeInTheDocument();
  });

  it('explains access denial and links nowhere sensitive', () => {
    seedSession('CUSTOMER');
    renderApp(<AdminEvents />);
    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/only administrators/i);
  });
});
