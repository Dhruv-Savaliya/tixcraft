import { AppException } from '../common/errors/app.exception';

export interface EventSearchQuery {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPriceMinor?: number;
  maxPriceMinor?: number;
}

function parseDate(value: string, field: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AppException(400, 'VALIDATION_ERROR', `${field} must be a valid ISO 8601 date`);
  }
  return date;
}

/** Builds the Prisma filter: upcoming + non-deleted, plus every provided filter ANDed. */
export function buildSearchWhere(query: EventSearchQuery, now: Date) {
  const startsAt: { gt: Date; gte?: Date; lte?: Date } = { gt: now };
  const from = query.dateFrom ? parseDate(query.dateFrom, 'dateFrom') : undefined;
  const to = query.dateTo ? parseDate(query.dateTo, 'dateTo') : undefined;
  if (from && to && from > to) {
    throw new AppException(400, 'VALIDATION_ERROR', 'dateFrom must not be after dateTo');
  }
  if (from) startsAt.gte = from;
  if (to) startsAt.lte = to;

  const { minPriceMinor: min, maxPriceMinor: max } = query;
  if (min !== undefined && max !== undefined && min > max) {
    throw new AppException(400, 'VALIDATION_ERROR', 'minPriceMinor must not exceed maxPriceMinor');
  }

  return {
    deletedAt: null,
    startsAt,
    ...(query.name && { name: { contains: query.name, mode: 'insensitive' as const } }),
    ...(query.venue && { venue: { contains: query.venue, mode: 'insensitive' as const } }),
    ...(query.category && { category: { equals: query.category, mode: 'insensitive' as const } }),
    ...((min !== undefined || max !== undefined) && {
      ticketPriceMinor: {
        ...(min !== undefined && { gte: min }),
        ...(max !== undefined && { lte: max }),
      },
    }),
  };
}
