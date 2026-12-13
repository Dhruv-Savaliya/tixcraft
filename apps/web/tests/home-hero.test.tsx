import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeHero } from '@/features/home/home-hero';
import { json, renderApp, sampleEvent, seedSession } from './helpers';

describe('HomeHero', () => {
  beforeEach(() =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json([])),
    ),
  );
  afterEach(() => vi.unstubAllGlobals());

  it('leads visitors to events with the new headline and a how-it-works anchor', () => {
    seedSession(null);
    renderApp(<HomeHero />);
    expect(
      screen.getByRole('heading', { level: 1, name: /find something worth showing up for/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore events' })).toHaveAttribute('href', '/events');
    expect(screen.getByRole('link', { name: /how tixcraft works/i })).toHaveAttribute(
      'href',
      '#how-heading',
    );
  });

  it('shows a real next event on the ticket when events exist, with no sample label', async () => {
    seedSession('CUSTOMER');
    vi.mocked(fetch).mockResolvedValue(json([sampleEvent({ name: 'Real Gig' })]));
    renderApp(<HomeHero />);
    expect(await screen.findByText('Real Gig')).toBeInTheDocument();
    expect(screen.queryByText(/sample ticket/i)).not.toBeInTheDocument();
  });
});
