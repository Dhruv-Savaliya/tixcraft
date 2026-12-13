import { Inject, Injectable } from '@nestjs/common';
import type { AdminStatsResponse } from '@tixcraft/contracts';
import { CLOCK, type Clock } from '../common/clock/clock';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async stats(): Promise<AdminStatsResponse> {
    const { event, booking, user } = this.prisma.client;
    const now = this.now();
    const live = { deletedAt: null };
    const upcoming = { ...live, startsAt: { gt: now } };

    const [total, upcomingCount, soldOut, byStatus, customers] = await Promise.all([
      event.count({ where: live }),
      event.count({ where: upcoming }),
      event.count({ where: { ...upcoming, seatsAvailable: 0 } }),
      booking.groupBy({
        by: ['status'],
        _count: { _all: true },
        _sum: { ticketCount: true, totalPriceMinor: true },
      }),
      user.count({ where: { role: 'CUSTOMER' } }),
    ]);

    const confirmed = byStatus.find((row) => row.status === 'CONFIRMED');
    const cancelled = byStatus.find((row) => row.status === 'CANCELLED');
    return {
      events: { total, upcoming: upcomingCount, soldOut },
      bookings: { confirmed: confirmed?._count._all ?? 0, cancelled: cancelled?._count._all ?? 0 },
      ticketsSold: confirmed?._sum.ticketCount ?? 0,
      revenueMinor: Number(confirmed?._sum.totalPriceMinor ?? 0), // bounded by seats x price
      customers,
    };
  }
}
