import { Inject, Injectable } from '@nestjs/common';
import type { EventResponse } from '@tixcraft/contracts';
import { CLOCK, type Clock } from '../common/clock/clock';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../database/prisma.service';
import { buildSearchWhere, type EventSearchQuery } from './event-search';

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

  async listUpcoming(): Promise<EventResponse[]> {
    return this.findMany({ deletedAt: null, startsAt: { gt: this.now() } });
  }

  async search(query: EventSearchQuery): Promise<EventResponse[]> {
    return this.findMany(buildSearchWhere(query, this.now()));
  }

  async update(id: string, input: EventDetailsInput): Promise<EventResponse> {
    await this.requireActive(id);
    try {
      const row = await this.prisma.client.event.update({
        where: { id },
        data: normalizeDetails(input),
      });
      return toEventResponse(row);
    } catch (error) {
      return rethrowDuplicate(error);
    }
  }

  async remove(id: string): Promise<void> {
    const row = await this.prisma.client.event.findUnique({ where: { id } });
    if (!row || row.deletedAt) {
      throw new AppException(404, 'NOT_FOUND', 'Event not found');
    }
    await this.prisma.client.event.update({ where: { id }, data: { deletedAt: this.now() } });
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

  private async findMany(where: object): Promise<EventResponse[]> {
    const rows = await this.prisma.client.event.findMany({
      where,
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toEventResponse);
  }

  private async requireActive(id: string): Promise<void> {
    const row = await this.prisma.client.event.findUnique({ where: { id } });
    if (!row) {
      throw new AppException(404, 'NOT_FOUND', 'Event not found');
    }
    if (row.deletedAt) {
      throw new AppException(409, 'EVENT_UNAVAILABLE', 'Event is no longer available');
    }
  }
}
