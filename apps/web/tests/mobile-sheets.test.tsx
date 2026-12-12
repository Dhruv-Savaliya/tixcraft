import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '@/components/ui/dialog';
import { EventsBrowser } from '@/features/events/events-browser';
import { json, renderApp, sampleEvent, seedSession } from './helpers';

function setViewport(mobile: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: mobile && query.includes('max-width'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

const urlOf = (call: unknown[]) => String(call[0]);

describe('mobile filter drawer', () => {
  beforeEach(() => {
    seedSession('CUSTOMER');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => json([sampleEvent()])),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('keeps filters inline on wide screens', async () => {
    setViewport(false);
    renderApp(<EventsBrowser />);
    await screen.findByText('Tech Conference');
    expect(screen.queryByRole('button', { name: /^filters/i })).not.toBeInTheDocument();
    expect(screen.getByText('More filters')).toBeInTheDocument();
  });

  it('moves filters into a drawer on small screens and applies them', async () => {
    setViewport(true);
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await screen.findByText('Tech Conference');

    expect(screen.queryByLabelText('Venue')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^filters$/i }));

    const drawer = screen.getByRole('dialog', { name: /filters/i });
    await user.type(within(drawer).getByLabelText('Venue'), 'Pune');
    await user.click(within(drawer).getByRole('button', { name: /show results/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(vi.mocked(fetch).mock.calls.some((c) => urlOf(c).includes('venue=Pune'))).toBe(true),
    );
    expect(screen.getByRole('button', { name: /filters \(1\)/i })).toBeInTheDocument();
  });

  it('clears all filters from the drawer', async () => {
    setViewport(true);
    const user = userEvent.setup();
    renderApp(<EventsBrowser />);
    await screen.findByText('Tech Conference');

    await user.click(screen.getByRole('button', { name: /^filters$/i }));
    await user.type(screen.getByLabelText('Venue'), 'Pune');
    await user.click(screen.getByRole('button', { name: /show results/i }));
    await user.click(await screen.findByRole('button', { name: /filters \(1\)/i }));
    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    expect(await screen.findByRole('button', { name: /^filters$/i })).toBeInTheDocument();
  });
});

describe('Dialog as a bottom sheet', () => {
  it('closes when the dimmed backdrop is pressed, but not when the panel is', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <Dialog title="Sheet" onClose={onClose}>
        <p>Body</p>
      </Dialog>,
    );

    await user.click(screen.getByText('Body'));
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByTestId('dialog-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows a decorative grab handle and respects the device safe area', () => {
    render(
      <Dialog title="Sheet" onClose={() => {}}>
        <p>Body</p>
      </Dialog>,
    );
    expect(screen.getByTestId('sheet-handle')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('dialog').className).toContain('tix-sheet');
  });
});
