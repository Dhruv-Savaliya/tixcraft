import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from '@/features/events/event-card';
import { sampleEvent } from './helpers';

const renderCard = (over: Record<string, unknown> = {}, onBook = vi.fn()) => {
  render(<EventCard event={sampleEvent(over)} onBook={onBook} />);
  return onBook;
};

describe('EventCard', () => {
  it('offers Book with the event name and calls onBook', async () => {
    const onBook = renderCard();
    await userEvent.click(screen.getByRole('button', { name: 'Book Tech Conference' }));
    expect(onBook).toHaveBeenCalledTimes(1);
  });

  it('uses the singular for one seat and still allows booking', () => {
    renderCard({ seatsAvailable: 1 });
    expect(screen.getByText('1 seat left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book/i })).toBeEnabled();
  });

  it('shows the low-stock count in the marquee colour only at 5 seats or fewer', () => {
    const { unmount } = render(
      <EventCard event={sampleEvent({ seatsAvailable: 5 })} onBook={vi.fn()} />,
    );
    expect(screen.getByText('5 seats left').className).toContain('tix-marquee');
    unmount();
    render(<EventCard event={sampleEvent({ seatsAvailable: 6 })} onBook={vi.fn()} />);
    expect(screen.getByText('6 seats left').className).not.toContain('tix-marquee');
  });

  it('disables the button as Sold out at zero seats', () => {
    renderCard({ seatsAvailable: 0 });
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('disables the button as Started once the event has begun', () => {
    renderCard({ startsAt: '2020-01-01T00:00:00.000Z' });
    expect(screen.getByRole('button', { name: 'Started' })).toBeDisabled();
  });

  it('says Free for a zero-price event and "No seats left" when sold out', () => {
    renderCard({ ticketPriceMinor: 0, seatsAvailable: 0 });
    expect(screen.getByText('Free')).toBeInTheDocument();
    expect(screen.getByText('No seats left')).toBeInTheDocument();
    expect(screen.queryByText('0 seats left')).not.toBeInTheDocument();
  });
});
