import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeUpcoming } from '@/features/home/home-upcoming';
import { TicketPreview } from '@/components/ticket-preview';
import { render } from '@testing-library/react';
import { json, renderApp, sampleEvent, seedSession } from './helpers';

describe('HomeUpcoming', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it('shows the next real events to a signed-in customer, at most three', async () => {
    seedSession('CUSTOMER');
    vi.mocked(fetch).mockResolvedValue(
      json(
        [1, 2, 3, 4].map((n) =>
          sampleEvent({ id: `e${n}`, eventCode: `EVT-${n}`, name: `Event number ${n}` }),
        ),
      ),
    );
    renderApp(<HomeUpcoming />);

    const heading = await screen.findByRole('heading', { name: /coming up/i });
    const section = heading.closest('section') as HTMLElement;
    expect(await within(section).findByText('Event number 1')).toBeInTheDocument();
    expect(within(section).getByText('Event number 3')).toBeInTheDocument();
    expect(within(section).queryByText('Event number 4')).not.toBeInTheDocument();
    expect(within(section).getByRole('link', { name: /see all events/i })).toHaveAttribute(
      'href',
      '/events',
    );
  });

  it('shows real public events to a visitor without calling the protected API', async () => {
    seedSession(null);
    vi.mocked(fetch).mockImplementation(async (input) =>
      String(input).includes('/auth/refresh')
        ? new Response(null, { status: 401 })
        : json([sampleEvent({ name: 'Public Gig' })]),
    );
    renderApp(<HomeUpcoming />);
    expect(await screen.findByText('Public Gig')).toBeInTheDocument();
    const urls = vi.mocked(fetch).mock.calls.map((c) => String(c[0]));
    expect(urls.some((u) => u.includes('/public/events'))).toBe(true);
    expect(urls.some((u) => /\/events(\?|\/search)/.test(u) && !u.includes('/public/'))).toBe(
      false,
    );
  });

  it('states nothing when there are no upcoming events instead of inventing any', async () => {
    seedSession('CUSTOMER');
    vi.mocked(fetch).mockResolvedValue(json([]));
    renderApp(<HomeUpcoming />);
    expect(await screen.findByText(/no upcoming events yet/i)).toBeInTheDocument();
  });
});

describe('TicketPreview', () => {
  it('is labelled as a sample so it is not mistaken for a real event', () => {
    render(<TicketPreview />);
    expect(screen.getByText(/sample ticket/i)).toBeInTheDocument();
  });
});
