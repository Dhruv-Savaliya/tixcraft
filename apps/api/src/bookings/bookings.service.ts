import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BookingResponse } from '@tixcraft/contracts';
import { CLOCK, type Clock } from '../common/clock/clock';
import { AppException } from '../common/errors/app.exception';
import { DEFAULT_LIMIT, decodeCursor, toPage, type Page } from '../common/pagination/cursor';
import type { AppEnv } from '../config/env';
import { PrismaService } from '../database/prisma.service';
import { MailService } from '../mail/mail.service';
import {
  bookingCancelledEmail,
  bookingConfirmedEmail,
  type BookingMailData,
} from '../mail/mail.templates';
import type { PageParams } from '../events/events.service';

export interface BookingListParams extends PageParams {
  status?: 'CONFIRMED' | 'CANCELLED';
}

interface BookingRow {
  id: string;
  userId: string;
  eventId: string;
  ticketCount: number;
  totalPriceMinor: bigint;
  bookedAt: Date;
  status: string;
  cancelledAt: Date | null;
}

interface EventSummaryRow {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  startsAt: Date;
}

function toBookingResponse(row: BookingRow, event?: EventSummaryRow | null): BookingResponse {
  return {
    id: row.id,
    userId: row.userId,
    eventId: row.eventId,
    ticketCount: row.ticketCount,
    totalPriceMinor: Number(row.totalPriceMinor), // bounded: price <= 1e9 * tickets <= 1e6
    bookedAt: row.bookedAt.toISOString(),
    status: row.status as BookingResponse['status'],
    cancelledAt: row.cancelledAt ? row.cancelledAt.toISOString() : null,
    ...(event && {
      event: {
        id: event.id,
        eventCode: event.eventCode,
        name: event.name,
        venue: event.venue,
        startsAt: event.startsAt.toISOString(),
      },
    }),
  };
}

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
    private readonly mail: MailService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  /**
   * Emails after the transaction has committed, never inside it, and only to verified addresses.
   * Fire-and-forget: a mail outage must not change the result of a booking.
   */
  private notify(
    userId: string,
    build: (
      appUrl: string,
      data: BookingMailData,
    ) => { subject: string; html: string; text: string },
    data: BookingMailData,
  ): void {
    void (async () => {
      const user = await this.prisma.client.user.findUnique({ where: { id: userId } });
      if (!user?.emailVerifiedAt) return;
      const appUrl = this.config.get('APP_URL', { infer: true }).replace(/\/+$/, '');
      await this.mail.send({ to: user.email, ...build(appUrl, data) });
    })().catch((error: Error) => this.logger.warn(`Booking email failed: ${error.message}`));
  }

  async book(userId: string, eventId: string, tickets: number): Promise<BookingResponse> {
    const { response, mailData } = await this.bookInTransaction(userId, eventId, tickets);
    this.notify(userId, bookingConfirmedEmail, mailData);
    return response;
  }

  private bookInTransaction(userId: string, eventId: string, tickets: number) {
    return this.prisma.client.$transaction(async (tx) => {
      // Row lock: concurrent bookings of the same event queue here, so stock can never go negative.
      await tx.$queryRaw`SELECT id FROM events WHERE id = ${eventId}::uuid FOR UPDATE`;
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new AppException(404, 'NOT_FOUND', 'Event not found');
      }
      if (event.deletedAt) {
        throw new AppException(409, 'EVENT_UNAVAILABLE', 'Event is no longer available');
      }
      if (event.startsAt <= this.now()) {
        throw new AppException(409, 'EVENT_STARTED', 'Event has already started');
      }
      if (event.seatsAvailable < tickets) {
        throw new AppException(409, 'INSUFFICIENT_SEATS', 'Not enough seats available');
      }

      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: { decrement: tickets } },
      });
      const booking = await tx.booking.create({
        data: {
          userId,
          eventId,
          ticketCount: tickets,
          totalPriceMinor: BigInt(event.ticketPriceMinor) * BigInt(tickets), // price snapshot
          status: 'CONFIRMED',
        },
      });
      return {
        response: toBookingResponse(booking),
        mailData: {
          id: booking.id,
          eventName: event.name,
          venue: event.venue,
          startsAt: event.startsAt,
          tickets,
          totalMinor: Number(booking.totalPriceMinor),
        },
      };
    });
  }

  /** Newest first. Keyset over (bookedAt, id) descending; the user comes only from the verified JWT. */
  async listMine(userId: string, page: BookingListParams): Promise<Page<BookingResponse>> {
    const limit = page.limit ?? DEFAULT_LIMIT;
    const clauses: object[] = [{ userId }];
    if (page.status) {
      clauses.push({ status: page.status });
    }
    if (page.cursor) {
      const after = decodeCursor(page.cursor);
      const bookedAt = new Date(after.at);
      clauses.push({ OR: [{ bookedAt: { lt: bookedAt } }, { bookedAt, id: { lt: after.id } }] });
    }
    const rows = await this.prisma.client.booking.findMany({
      where: { AND: clauses },
      include: { event: true },
      orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    return toPage(
      rows,
      limit,
      (row) => toBookingResponse(row, row.event),
      (row) => ({ at: row.bookedAt.toISOString(), id: row.id }),
    );
  }

  async cancel(userId: string, bookingId: string): Promise<BookingResponse> {
    const { response, mailData } = await this.cancelInTransaction(userId, bookingId);
    this.notify(userId, bookingCancelledEmail, mailData);
    return response;
  }

  private cancelInTransaction(userId: string, bookingId: string) {
    return this.prisma.client.$transaction(async (tx) => {
      const preview = await tx.booking.findUnique({ where: { id: bookingId } });
      if (!preview) {
        throw new AppException(404, 'NOT_FOUND', 'Booking not found');
      }
      if (preview.userId !== userId) {
        throw new AppException(403, 'FORBIDDEN', 'You can only cancel your own bookings');
      }

      // Same lock order as booking (event first); then re-read the booking under the lock.
      await tx.$queryRaw`SELECT id FROM events WHERE id = ${preview.eventId}::uuid FOR UPDATE`;
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });
      if (!booking) {
        throw new AppException(404, 'NOT_FOUND', 'Booking not found');
      }
      if (booking.status === 'CANCELLED') {
        throw new AppException(409, 'ALREADY_CANCELLED', 'Booking is already cancelled');
      }
      if (booking.event.startsAt <= this.now()) {
        throw new AppException(409, 'EVENT_STARTED', 'Event has already started');
      }

      const cancelled = await tx.booking.update({
        where: { id: bookingId },
        data: { status: 'CANCELLED', cancelledAt: this.now() },
      });
      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.ticketCount } },
      });
      return {
        response: toBookingResponse(cancelled),
        mailData: {
          id: cancelled.id,
          eventName: booking.event.name,
          venue: booking.event.venue,
          startsAt: booking.event.startsAt,
          tickets: booking.ticketCount,
          totalMinor: Number(cancelled.totalPriceMinor),
        },
      };
    });
  }
}
