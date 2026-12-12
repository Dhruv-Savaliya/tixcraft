import { AppException } from '../errors/app.exception';

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export interface CursorPosition {
  /** Value of the sort column (an ISO timestamp), e.g. startsAt or bookedAt. */
  at: string;
  id: string;
}

export interface Page<T> {
  items: T[];
  /** Present only when more rows exist after this page. */
  nextCursor?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const invalid = () => new AppException(400, 'VALIDATION_ERROR', 'cursor is invalid');

/** Opaque, URL-safe keyset cursor over (timestamp, id). Clients must not parse it. */
export function encodeCursor(position: CursorPosition): string {
  return Buffer.from(JSON.stringify({ s: position.at, i: position.id })).toString('base64url');
}

export function decodeCursor(cursor: string): CursorPosition {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw invalid();
  }
  const { s, i } = (parsed ?? {}) as { s?: unknown; i?: unknown };
  if (
    typeof s !== 'string' ||
    typeof i !== 'string' ||
    Number.isNaN(new Date(s).getTime()) ||
    !UUID.test(i)
  ) {
    throw invalid();
  }
  return { at: s, id: i };
}

/**
 * Turns `limit + 1` fetched rows into a page: the extra row only proves another page exists,
 * so it is dropped and the cursor points at the last row that is returned.
 */
export function toPage<TRow, TItem>(
  rows: TRow[],
  limit: number,
  toItem: (row: TRow) => TItem,
  positionOf: (row: TRow) => CursorPosition,
): Page<TItem> {
  const kept = rows.slice(0, limit);
  const last = kept[kept.length - 1];
  const items = kept.map(toItem);
  return rows.length > limit && last
    ? { items, nextCursor: encodeCursor(positionOf(last)) }
    : { items };
}
