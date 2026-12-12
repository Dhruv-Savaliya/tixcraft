import { EventsService } from './events.service';
import { buildSearchWhere } from './event-search';

const NOW = new Date('2026-12-12T00:00:00Z');
const future = '2027-01-15T12:00:00.000Z';

const row = (over: object = {}) => ({
  id: 'e1',
  eventCode: 'EVT-001',
  name: 'Tech Conf',
  venue: 'Ahmedabad',
  category: 'conference',
  startsAt: new Date(future),
  ticketPriceMinor: 50000,
  seatsAvailable: 100,
  deletedAt: null,
  ...over,
});

function setup() {
  const event = {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  };
  const booking = { aggregate: jest.fn() };
  const tx = { event, booking, $queryRaw: jest.fn().mockResolvedValue([]) };
  const prisma = {
    client: { event, booking, $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) },
  };
  const service = new EventsService(prisma as never, () => NOW);
  return { service, event, booking, tx };
}

const dto = {
  eventCode: ' evt-001 ',
  name: ' Tech Conf ',
  venue: 'Ahmedabad',
  category: 'Conference',
  startsAt: future,
  ticketPriceMinor: 50000,
  seatsAvailable: 100,
};

describe('EventsService.create', () => {
  it('normalizes code/category and returns the contract shape', async () => {
    const { service, event } = setup();
    event.create.mockResolvedValue(row());

    const result = await service.create(dto);

    expect(event.create.mock.calls[0][0].data).toMatchObject({
      eventCode: 'EVT-001',
      name: 'Tech Conf',
      category: 'conference',
    });
    expect(result).toEqual({
      id: 'e1',
      eventCode: 'EVT-001',
      name: 'Tech Conf',
      venue: 'Ahmedabad',
      category: 'conference',
      startsAt: future,
      ticketPriceMinor: 50000,
      seatsAvailable: 100,
    });
  });

  it('rejects a start time that is not in the future', async () => {
    const { service, event } = setup();
    await expect(
      service.create({ ...dto, startsAt: '2026-01-01T00:00:00Z' }),
    ).rejects.toMatchObject({
      status: 400,
    });
    expect(event.create).not.toHaveBeenCalled();
  });

  it('maps a unique violation to 409 DUPLICATE_EVENT_CODE', async () => {
    const { service, event } = setup();
    event.create.mockRejectedValue(Object.assign(new Error('u'), { code: 'P2002' }));
    await expect(service.create(dto)).rejects.toMatchObject({
      status: 409,
      response: { code: 'DUPLICATE_EVENT_CODE' },
    });
  });
});

describe('EventsService.listUpcoming', () => {
  it('queries only non-deleted future events ordered by startsAt then id', async () => {
    const { service, event } = setup();
    event.findMany.mockResolvedValue([row()]);

    const result = await service.listUpcoming();

    expect(event.findMany).toHaveBeenCalledWith({
      where: { deletedAt: null, startsAt: { gt: NOW } },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });
    expect(result).toHaveLength(1);
  });
});

describe('buildSearchWhere', () => {
  it('ANDs every filter, case-insensitively, on top of upcoming/non-deleted', () => {
    expect(
      buildSearchWhere(
        {
          name: 'tech',
          venue: 'ahd',
          category: 'Conference',
          dateFrom: '2027-01-01T00:00:00Z',
          dateTo: '2027-02-01T00:00:00Z',
          minPriceMinor: 100,
          maxPriceMinor: 900,
        },
        NOW,
      ),
    ).toEqual({
      deletedAt: null,
      startsAt: {
        gt: NOW,
        gte: new Date('2027-01-01T00:00:00Z'),
        lte: new Date('2027-02-01T00:00:00Z'),
      },
      name: { contains: 'tech', mode: 'insensitive' },
      venue: { contains: 'ahd', mode: 'insensitive' },
      category: { equals: 'Conference', mode: 'insensitive' },
      ticketPriceMinor: { gte: 100, lte: 900 },
    });
  });

  it('adds nothing beyond the base filter when the query is empty', () => {
    expect(buildSearchWhere({}, NOW)).toEqual({ deletedAt: null, startsAt: { gt: NOW } });
  });

  it.each([
    [{ dateFrom: '2027-02-01T00:00:00Z', dateTo: '2027-01-01T00:00:00Z' }],
    [{ minPriceMinor: 500, maxPriceMinor: 100 }],
    [{ dateFrom: 'not-a-date' }],
  ])('rejects invalid/reversed range %j with 400', (query) => {
    expect(() => buildSearchWhere(query, NOW)).toThrow(expect.objectContaining({ status: 400 }));
  });
});

describe('EventsService.update', () => {
  const { seatsAvailable: _omit, ...updateDto } = dto;

  it('404s for a missing event and 409 EVENT_UNAVAILABLE for a deleted one', async () => {
    const { service, event } = setup();
    event.findUnique.mockResolvedValueOnce(null);
    await expect(service.update('e1', updateDto)).rejects.toMatchObject({ status: 404 });

    event.findUnique.mockResolvedValueOnce(row({ deletedAt: NOW }));
    await expect(service.update('e1', updateDto)).rejects.toMatchObject({
      status: 409,
      response: { code: 'EVENT_UNAVAILABLE' },
    });
  });

  it('updates details without touching seats and maps duplicate codes to 409', async () => {
    const { service, event } = setup();
    event.findUnique.mockResolvedValue(row());
    event.update.mockResolvedValue(row({ name: 'Tech Conf' }));
    await service.update('e1', updateDto);
    expect(event.update.mock.calls[0][0].data).not.toHaveProperty('seatsAvailable');

    event.update.mockRejectedValue(Object.assign(new Error('u'), { code: 'P2002' }));
    await expect(service.update('e1', updateDto)).rejects.toMatchObject({
      response: { code: 'DUPLICATE_EVENT_CODE' },
    });
  });
});

describe('EventsService.remove', () => {
  it('soft-deletes by setting deletedAt (never deleting rows)', async () => {
    const { service, event } = setup();
    event.findUnique.mockResolvedValue(row());
    event.update.mockResolvedValue(row({ deletedAt: NOW }));

    await service.remove('e1');

    expect(event.update).toHaveBeenCalledWith({ where: { id: 'e1' }, data: { deletedAt: NOW } });
  });

  it('404s when the event is missing or already deleted', async () => {
    const { service, event } = setup();
    event.findUnique.mockResolvedValue(row({ deletedAt: NOW }));
    await expect(service.remove('e1')).rejects.toMatchObject({ status: 404 });
  });
});

describe('EventsService.addSeats', () => {
  it('locks the row, increments seats and returns the event', async () => {
    const { service, event, booking, tx } = setup();
    event.findUnique.mockResolvedValue(row());
    booking.aggregate.mockResolvedValue({ _sum: { ticketCount: 10 } });
    event.update.mockResolvedValue(row({ seatsAvailable: 150 }));

    const result = await service.addSeats('e1', 50);

    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(event.update).toHaveBeenCalledWith({
      where: { id: 'e1' },
      data: { seatsAvailable: { increment: 50 } },
    });
    expect(result.seatsAvailable).toBe(150);
  });

  it('rejects when total capacity would exceed 1,000,000 and changes nothing', async () => {
    const { service, event, booking } = setup();
    event.findUnique.mockResolvedValue(row({ seatsAvailable: 999_990 }));
    booking.aggregate.mockResolvedValue({ _sum: { ticketCount: 5 } });

    await expect(service.addSeats('e1', 10)).rejects.toMatchObject({ status: 400 });
    expect(event.update).not.toHaveBeenCalled();
  });

  it('404s for a missing event, 409 for a deleted one', async () => {
    const { service, event } = setup();
    event.findUnique.mockResolvedValueOnce(null);
    await expect(service.addSeats('e1', 5)).rejects.toMatchObject({ status: 404 });
    event.findUnique.mockResolvedValueOnce(row({ deletedAt: NOW }));
    await expect(service.addSeats('e1', 5)).rejects.toMatchObject({ status: 409 });
  });
});
