import { Inject, Injectable } from '@nestjs/common';
import type { EventResponse } from '@tixcraft/contracts';
import { CLOCK, type Clock } from '../common/clock/clock';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../database/prisma.service';
import { DEFAULT_LIMIT, decodeCursor, encodeCursor, type Page } from '../common/pagination/cursor';
import { buildSearchWhere, type EventSearchQuery } from './event-search';

export interface PageParams {
  limit?: number;
  cursor?: string;
}

export const MAX_CAPACITY = 1_000_000;

export interface EventDetailsInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceMinor: number;
}

interface EventRow {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  ticketPriceMinor: number;
  seatsAvailable: number;
  deletedAt: Date | null;
}

export function toEventResponse(row: EventRow): EventResponse {
  return {
    id: row.id,
    eventCode: row.eventCode,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.startsAt.toISOString(),
    ticketPriceMinor: row.ticketPriceMinor,
    seatsAvailable: row.seatsAvailable,
  };
}

function normalizeDetails(input: EventDetailsInput) {
  return {
    eventCode: input.eventCode.trim().toUpperCase(),
    name: input.name.trim(),
    venue: input.venue.trim(),
    category: input.category.trim().toLowerCase(),
    startsAt: new Date(input.startsAt),
    ticketPriceMinor: input.ticketPriceMinor,
  };
}

function rethrowDuplicate(error: unknown): never {
  if ((error as { code?: string }).code === 'P2002') {
    throw new AppException(409, 'DUPLICATE_EVENT_CODE', 'An event with this code already exists');
  }
  throw error;
}

type Tx = Parameters<Parameters<PrismaService['client']['$transaction']>[0]>[0];

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async create(input: EventDetailsInput & { seatsAvailable: number }): Promise<EventResponse> {
    const data = { ...normalizeDetails(input), seatsAvailable: input.seatsAvailable };
    if (data.startsAt <= this.now()) {
      throw new AppException(400, 'VALIDATION_ERROR', 'startsAt must be in the future');
    }
    try {
      return toEventResponse(await this.prisma.client.event.create({ data }));
    } catch (error) {
      return rethrowDuplicate(error);
    }
  }

  listUpcoming(page: PageParams): Promise<Page<EventResponse>> {
    return this.findPage({ deletedAt: null, startsAt: { gt: this.now() } }, page);
  }

  search(query: EventSearchQuery & PageParams): Promise<Page<EventResponse>> {
    return this.findPage(buildSearchWhere(query, this.now()), query);
  }

  async update(id: string, input: EventDetailsInput): Promise<EventResponse> {
    return this.withEventLock(id, async (tx) => {
      await this.requireActive(tx, id);
      try {
        return toEventResponse(
          await tx.event.update({ where: { id }, data: normalizeDetails(input) }),
        );
      } catch (error) {
        return rethrowDuplicate(error);
      }
    });
  }

  async remove(id: string): Promise<void> {
    await this.withEventLock(id, async (tx) => {
      const row = await tx.event.findUnique({ where: { id } });
      if (!row || row.deletedAt) {
        throw new AppException(404, 'NOT_FOUND', 'Event not found');
      }
      await tx.event.update({ where: { id }, data: { deletedAt: this.now() } });
    });
  }

  async addSeats(id: string, seats: number): Promise<EventResponse> {
    return this.prisma.client.$transaction(async (tx) => {
      // Row lock serializes against concurrent bookings, cancellations and other seat additions.
      await tx.$queryRaw`SELECT id FROM events WHERE id = ${id}::uuid FOR UPDATE`;
      const row = await tx.event.findUnique({ where: { id } });
      if (!row) {
        throw new AppException(404, 'NOT_FOUND', 'Event not found');
      }
      if (row.deletedAt) {
        throw new AppException(409, 'EVENT_UNAVAILABLE', 'Event is no longer available');
      }
      const sold = await tx.booking.aggregate({
        where: { eventId: id, status: 'CONFIRMED' },
        _sum: { ticketCount: true },
      });
      const capacity = row.seatsAvailable + (sold._sum.ticketCount ?? 0) + seats;
      if (capacity > MAX_CAPACITY) {
        throw new AppException(
          400,
          'VALIDATION_ERROR',
          `Total capacity cannot exceed ${MAX_CAPACITY}`,
        );
      }
      return toEventResponse(
        await tx.event.update({ where: { id }, data: { seatsAvailable: { increment: seats } } }),
      );
    });
  }

  /** Same lock and order as booking/cancel: the event row first, so admin writes serialize with them. */
  private withEventLock<T>(id: string, work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM events WHERE id = ${id}::uuid FOR UPDATE`;
      return work(tx);
    });
  }

  /** Keyset pagination on (startsAt, id): stable under inserts and index-friendly, unlike OFFSET. */
  private async findPage(base: object, page: PageParams): Promise<Page<EventResponse>> {
    const limit = page.limit ?? DEFAULT_LIMIT;
    const clauses: object[] = [base];
    if (page.cursor) {
      const after = decodeCursor(page.cursor);
      const startsAt = new Date(after.startsAt);
      clauses.push({ OR: [{ startsAt: { gt: startsAt } }, { startsAt, id: { gt: after.id } }] });
    }
    const rows = await this.prisma.client.event.findMany({
      where: { AND: clauses },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: limit + 1, // one extra row tells us whether another page exists
    });
    const items = rows.slice(0, limit).map(toEventResponse);
    const last = items[items.length - 1];
    return rows.length > limit && last
      ? { items, nextCursor: encodeCursor({ startsAt: last.startsAt, id: last.id }) }
      : { items };
  }

  private async requireActive(tx: Tx, id: string): Promise<void> {
    const row = await tx.event.findUnique({ where: { id } });
    if (!row) {
      throw new AppException(404, 'NOT_FOUND', 'Event not found');
    }
    if (row.deletedAt) {
      throw new AppException(409, 'EVENT_UNAVAILABLE', 'Event is no longer available');
    }
  }
}
