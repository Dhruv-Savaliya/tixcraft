import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoadMore } from '@/components/ui/load-more';
import { apiRequestPage } from '@/lib/api-client';
import { jsonPage } from './helpers';

describe('apiRequestPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it('returns the array body and the X-Next-Cursor header', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonPage([{ id: 'a' }], 'cur-1'));
    await expect(apiRequestPage('/events')).resolves.toEqual({
      items: [{ id: 'a' }],
      nextCursor: 'cur-1',
    });
  });

  it('has no cursor on the last page', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonPage([]));
    await expect(apiRequestPage('/events')).resolves.toEqual({ items: [], nextCursor: undefined });
  });
});

describe('LoadMore', () => {
  it('renders nothing when there is no next page', () => {
    const { container } = render(<LoadMore hasMore={false} loading={false} onClick={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('calls onClick, and is disabled with a busy label while loading', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<LoadMore hasMore loading={false} onClick={onClick} />);
    await userEvent.click(screen.getByRole('button', { name: /load more/i }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(<LoadMore hasMore loading onClick={onClick} />);
    expect(screen.getByRole('button', { name: /loading/i })).toBeDisabled();
  });
});
