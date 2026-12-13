import { decodeCursor, encodeCursor } from '../common/pagination/cursor';
import { BookingsService } from './bookings.service';

const NOW = new Date('2026-12-12T00:00:00Z');
const FUTURE = new Date('2027-01-15T12:00:00Z');

const eventRow = (over: object = {}) => ({
  id: 'e1',
  eventCode: 'EVT-1',
  name: 'Conf',
  venue: 'Hall',
  startsAt: FUTURE,
  ticketPriceMinor: 50000,
  seatsAvailable: 10,
  deletedAt: null,
  ...over,
});

const bookingRow = (over: object = {}) => ({
  id: 'b1',
  userId: 'u1',
  eventId: 'e1',
  ticketCount: 2,
  totalPriceMinor: BigInt(100000),
  bookedAt: NOW,
  status: 'CONFIRMED',
  cancelledAt: null,
  ...over,
});

function setup() {
  const event = { findUnique: jest.fn(), update: jest.fn() };
  const booking = {
    create: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
  };
  const tx = { event, booking, $queryRaw: jest.fn().mockResolvedValue([]) };
  const prisma = {
    client: { event, booking, $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) },
  };
  return { service: new BookingsService(prisma as never, () => NOW), event, booking, tx };
}

describe('BookingsService.book', () => {
  it('locks the event, decrements seats and snapshots the price in one transaction', async () => {
    const { service, event, booking, tx } = setup();
    event.findUnique.mockResolvedValue(eventRow());
    booking.create.mockResolvedValue(bookingRow());

    const result = await service.book('u1', 'e1', 2);

    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(event.update).toHaveBeenCalledWith({
      where: { id: 'e1' },
      data: { seatsAvailable: { decrement: 2 } },
    });
    expect(booking.create.mock.calls[0][0].data).toMatchObject({
      userId: 'u1',
      eventId: 'e1',
      ticketCount: 2,
      totalPriceMinor: BigInt(100000),
      status: 'CONFIRMED',
    });
    expect(result).toMatchObject({
      id: 'b1',
      ticketCount: 2,
      totalPriceMinor: 100000,
      status: 'CONFIRMED',
    });
    expect(typeof result.bookedAt).toBe('string');
  });

  it('rejects more tickets than available with 409 INSUFFICIENT_SEATS and mutates nothing', async () => {
    const { service, event, booking } = setup();
    event.findUnique.mockResolvedValue(eventRow({ seatsAvailable: 1 }));

    await expect(service.book('u1', 'e1', 2)).rejects.toMatchObject({
      status: 409,
      response: { code: 'INSUFFICIENT_SEATS' },
    });
    expect(event.update).not.toHaveBeenCalled();
    expect(booking.create).not.toHaveBeenCalled();
  });

  it('allows booking exactly the remaining seats', async () => {
    const { service, event, booking } = setup();
    event.findUnique.mockResolvedValue(eventRow({ seatsAvailable: 2 }));
    booking.create.mockResolvedValue(bookingRow());
    await expect(service.book('u1', 'e1', 2)).resolves.toBeDefined();
  });

  it.each([
    ['started (startsAt == now)', { startsAt: NOW }, 'EVENT_STARTED'],
    ['in the past', { startsAt: new Date('2026-01-01') }, 'EVENT_STARTED'],
    ['soft-deleted', { deletedAt: NOW }, 'EVENT_UNAVAILABLE'],
  ])('rejects an event that is %s with 409', async (_l, over, code) => {
    const { service, event, booking } = setup();
    event.findUnique.mockResolvedValue(eventRow(over));
    await expect(service.book('u1', 'e1', 1)).rejects.toMatchObject({
      status: 409,
      response: { code },
    });
    expect(booking.create).not.toHaveBeenCalled();
  });

  it('404s for a missing event', async () => {
    const { service, event } = setup();
    event.findUnique.mockResolvedValue(null);
    await expect(service.book('u1', 'e1', 1)).rejects.toMatchObject({ status: 404 });
  });
});

describe('BookingsService.listMine (server-side keyset pagination)', () => {
  const uid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const at = (n: number) => new Date(`2026-12-0${n}T10:00:00Z`);
  const mine = (n: number) => ({
    ...bookingRow({ id: uid(n), bookedAt: at(n) }),
    event: eventRow(),
  });

  it('queries only the current user, newest first, with a nested event summary', async () => {
    const { service, booking } = setup();
    booking.findMany.mockResolvedValue([{ ...bookingRow(), event: eventRow() }]);

    const page = await service.listMine('u1', {});

    const args = booking.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ AND: [{ userId: 'u1' }] });
    expect(args.orderBy).toEqual([{ bookedAt: 'desc' }, { id: 'desc' }]);
    expect(args.include).toEqual({ event: true });
    expect(args.take).toBe(21);
    expect(page.items[0]?.event).toMatchObject({ id: 'e1', name: 'Conf', venue: 'Hall' });
    expect(page.items[0]?.totalPriceMinor).toBe(100000);
    expect(page.nextCursor).toBeUndefined();
  });

  it('filters by status in the database query, still scoped to the user', async () => {
    const { service, booking } = setup();
    booking.findMany.mockResolvedValue([]);

    await service.listMine('u1', { status: 'CANCELLED' });

    expect(booking.findMany.mock.calls[0][0].where).toEqual({
      AND: [{ userId: 'u1' }, { status: 'CANCELLED' }],
    });
  });

  it('returns `limit` items and a cursor at the last one when more exist', async () => {
    const { service, booking } = setup();
    booking.findMany.mockResolvedValue([mine(3), mine(2), mine(1)]);

    const page = await service.listMine('u1', { limit: 2 });

    expect(page.items.map((b) => b.id)).toEqual([uid(3), uid(2)]);
    expect(decodeCursor(page.nextCursor ?? '')).toEqual({
      at: '2026-12-02T10:00:00.000Z',
      id: uid(2),
    });
  });

  it('continues strictly after the cursor, descending by (bookedAt, id), still scoped to the user', async () => {
    const { service, booking } = setup();
    booking.findMany.mockResolvedValue([]);
    const cursor = encodeCursor({ at: '2026-12-02T10:00:00.000Z', id: uid(2) });

    await service.listMine('u1', { cursor });

    expect(booking.findMany.mock.calls[0][0].where.AND).toEqual([
      { userId: 'u1' },
      {
        OR: [{ bookedAt: { lt: at(2) } }, { bookedAt: at(2), id: { lt: uid(2) } }],
      },
    ]);
  });

  it('rejects a malformed cursor with 400 before touching the database', async () => {
    const { service, booking } = setup();
    await expect(service.listMine('u1', { cursor: 'junk' })).rejects.toMatchObject({ status: 400 });
    expect(booking.findMany).not.toHaveBeenCalled();
  });
});

describe('BookingsService.cancel', () => {
  const withBooking = (over: object = {}, ev: object = {}) => {
    const ctx = setup();
    ctx.booking.findUnique.mockResolvedValue({ ...bookingRow(over), event: eventRow(ev) });
    ctx.booking.update.mockResolvedValue(
      bookingRow({ status: 'CANCELLED', cancelledAt: NOW, ...over }),
    );
    return ctx;
  };

  it('marks CANCELLED and restores exactly the reserved quantity', async () => {
    const { service, booking, event } = withBooking();

    const result = await service.cancel('u1', 'b1');

    expect(booking.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { status: 'CANCELLED', cancelledAt: NOW },
    });
    expect(event.update).toHaveBeenCalledWith({
      where: { id: 'e1' },
      data: { seatsAvailable: { increment: 2 } },
    });
    expect(result.status).toBe('CANCELLED');
    expect(result.totalPriceMinor).toBe(100000);
  });

  it('forbids a non-owner (even if admin) with 403 and changes nothing', async () => {
    const { service, booking, event } = withBooking({ userId: 'someone-else' });
    await expect(service.cancel('u1', 'b1')).rejects.toMatchObject({ status: 403 });
    expect(booking.update).not.toHaveBeenCalled();
    expect(event.update).not.toHaveBeenCalled();
  });

  it('rejects a repeated cancel with 409 ALREADY_CANCELLED and restores nothing', async () => {
    const { service, event } = withBooking({ status: 'CANCELLED' });
    await expect(service.cancel('u1', 'b1')).rejects.toMatchObject({
      status: 409,
      response: { code: 'ALREADY_CANCELLED' },
    });
    expect(event.update).not.toHaveBeenCalled();
  });

  it('rejects cancellation once the event has started with 409 EVENT_STARTED', async () => {
    const { service, event } = withBooking({}, { startsAt: NOW });
    await expect(service.cancel('u1', 'b1')).rejects.toMatchObject({
      status: 409,
      response: { code: 'EVENT_STARTED' },
    });
    expect(event.update).not.toHaveBeenCalled();
  });

  it('404s for an unknown booking', async () => {
    const { service, booking } = setup();
    booking.findUnique.mockResolvedValue(null);
    await expect(service.cancel('u1', 'b1')).rejects.toMatchObject({ status: 404 });
  });

  it('still allows owner cancellation for a soft-deleted event that has not started', async () => {
    const { service } = withBooking({}, { deletedAt: NOW });
    await expect(service.cancel('u1', 'b1')).resolves.toMatchObject({ status: 'CANCELLED' });
  });
});
