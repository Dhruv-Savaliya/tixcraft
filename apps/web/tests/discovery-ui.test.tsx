import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventCard } from '@/features/events/event-card';
import { EventsBrowser } from '@/features/events/events-browser';
import { setCategories, toggleSaved } from '@/lib/preferences';
import { json, renderApp, sampleEvent, seedSession } from './helpers';

const urlOf = (call: unknown[]) => String(call[0]);
const callsTo = (fragment: string) =>
  vi.mocked(fetch).mock.calls.filter((c) => urlOf(c).includes(fragment));

describe('EventCard discovery details', () => {
  it('shows a countdown from the real start time and decorative category art', () => {
    const { container } = render(<EventCard event={sampleEvent()} onBook={vi.fn()} />);
    expect(screen.getByText(/starts in \d+ days?/i)).toBeInTheDocument();
    const art = container.querySelector('[data-category-art]');
    expect(art).not.toBeNull();
    expect(art?.getAttribute('aria-hidden')).toBe('true');
  });

  it('toggles saved with an accessible pressed state', async () => {
    const onToggleSave = vi.fn();
    render(
      <EventCard
        event={sampleEvent()}
        onBook={vi.fn()}
        saved={false}
        onToggleSave={onToggleSave}
      />,
    );
    const save = screen.getByRole('button', { name: /save tech conference/i });
    expect(save).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(save);
    expect(onToggleSave).toHaveBeenCalledTimes(1);
  });
});

describe('EventsBrowser discovery', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    window.localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
    vi.mocked(fetch).mockImplementation(async () =>
      json([
        sampleEvent(),
        sampleEvent({ id: 'e2', eventCode: 'EVT-002', name: 'Jazz Night', category: 'music' }),
      ]),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('offers a Free quick filter that searches server-side for price 0', async () => {
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await screen.findByText('Tech Conference');
    const free = screen.getByRole('button', { name: 'Free' });
    expect(free).toHaveAttribute('aria-pressed', 'false');
    await user.click(free);
    await waitFor(() => expect(callsTo('/events/search')).toHaveLength(1));
    const url = new URL(urlOf(callsTo('/events/search')[0] ?? []));
    expect(url.searchParams.get('maxPriceMinor')).toBe('0');
    expect(screen.getByRole('button', { name: 'Free' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('offers a This weekend quick filter that sends a date range', async () => {
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await screen.findByText('Tech Conference');
    await user.click(screen.getByRole('button', { name: 'This weekend' }));
    await waitFor(() => expect(callsTo('/events/search')).toHaveLength(1));
    const url = new URL(urlOf(callsTo('/events/search')[0] ?? []));
    expect(url.searchParams.get('dateFrom')).toBeTruthy();
    expect(url.searchParams.get('dateTo')).toBeTruthy();
  });

  it('builds category chips from the real events and filters by one', async () => {
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await screen.findByText('Tech Conference');
    const group = screen.getByRole('group', { name: /categories/i });
    expect(within(group).getByRole('button', { name: 'music' })).toBeInTheDocument();
    await user.click(within(group).getByRole('button', { name: 'music' }));
    await waitFor(() => expect(callsTo('/events/search')).toHaveLength(1));
    expect(new URL(urlOf(callsTo('/events/search')[0] ?? [])).searchParams.get('category')).toBe(
      'music',
    );
  });

  it('shows no "Picked for you" section until the user chooses interests', async () => {
    renderApp(<EventsBrowser />);
    await screen.findByText('Tech Conference');
    expect(screen.queryByRole('heading', { name: /picked for you/i })).not.toBeInTheDocument();
  });

  it('shows picks from chosen interests, lets the user change them, and reset clears them', async () => {
    setCategories('u1', ['music']);
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    const heading = await screen.findByRole('heading', { name: /picked for you/i });
    const section = heading.closest('section') as HTMLElement;
    expect(within(section).getByText('Jazz Night')).toBeInTheDocument();
    expect(within(section).queryByText('Tech Conference')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset personalisation/i }));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: /picked for you/i })).not.toBeInTheDocument(),
    );
    expect(window.localStorage.getItem('tixcraft:prefs:u1')).toBeNull();
  });

  it('lists saved events in their own section', async () => {
    toggleSaved('u1', {
      id: 'e9',
      eventCode: 'EVT-009',
      name: 'Saved Gig',
      venue: 'Hall',
      category: 'music',
      startsAt: '2099-02-01T12:00:00.000Z',
      ticketPriceMinor: 0,
    });
    renderApp(<EventsBrowser />);
    const heading = await screen.findByRole('heading', { name: /^saved events/i });
    expect(within(heading.closest('section') as HTMLElement).getByText('Saved Gig')).toBeVisible();
  });

  it('records an opened event as recently viewed', async () => {
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await user.click(await screen.findByRole('button', { name: 'Book Tech Conference' }));
    await screen.findByRole('dialog');
    const stored = JSON.parse(window.localStorage.getItem('tixcraft:prefs:u1') ?? '{}');
    expect(stored.recent[0].name).toBe('Tech Conference');
  });
});
