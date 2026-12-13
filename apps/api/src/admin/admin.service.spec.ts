import { AdminService } from './admin.service';

const NOW = new Date('2026-12-13T00:00:00Z');

function setup() {
  const event = { count: jest.fn() };
  const booking = { groupBy: jest.fn() };
  const user = { count: jest.fn() };
  const service = new AdminService({ client: { event, booking, user } } as never, () => NOW);
  return { service, event, booking, user };
}

describe('AdminService.stats (real aggregates, no hard-coded numbers)', () => {
  it('counts live events, upcoming events, sold-out upcoming events and customers', async () => {
    const { service, event, booking, user } = setup();
    event.count.mockResolvedValueOnce(7).mockResolvedValueOnce(4).mockResolvedValueOnce(1);
    booking.groupBy.mockResolvedValue([]);
    user.count.mockResolvedValue(12);

    const stats = await service.stats();

    expect(event.count).toHaveBeenNthCalledWith(1, { where: { deletedAt: null } });
    expect(event.count).toHaveBeenNthCalledWith(2, {
      where: { deletedAt: null, startsAt: { gt: NOW } },
    });
    expect(event.count).toHaveBeenNthCalledWith(3, {
      where: { deletedAt: null, startsAt: { gt: NOW }, seatsAvailable: 0 },
    });
    expect(user.count).toHaveBeenCalledWith({ where: { role: 'CUSTOMER' } });
    expect(stats).toMatchObject({
      events: { total: 7, upcoming: 4, soldOut: 1 },
      customers: 12,
    });
  });

  it('sums tickets and revenue from confirmed bookings only and counts both statuses', async () => {
    const { service, event, booking, user } = setup();
    event.count.mockResolvedValue(0);
    user.count.mockResolvedValue(0);
    booking.groupBy.mockResolvedValue([
      {
        status: 'CONFIRMED',
        _count: { _all: 5 },
        _sum: { ticketCount: 11, totalPriceMinor: BigInt(550000) },
      },
      {
        status: 'CANCELLED',
        _count: { _all: 2 },
        _sum: { ticketCount: 3, totalPriceMinor: BigInt(150000) },
      },
    ]);

    const stats = await service.stats();

    expect(stats.bookings).toEqual({ confirmed: 5, cancelled: 2 });
    expect(stats.ticketsSold).toBe(11);
    expect(stats.revenueMinor).toBe(550000);
  });

  it('reports zeros when there are no bookings yet', async () => {
    const { service, event, booking, user } = setup();
    event.count.mockResolvedValue(0);
    user.count.mockResolvedValue(0);
    booking.groupBy.mockResolvedValue([]);

    const stats = await service.stats();

    expect(stats.bookings).toEqual({ confirmed: 0, cancelled: 0 });
    expect(stats.ticketsSold).toBe(0);
    expect(stats.revenueMinor).toBe(0);
  });
});
