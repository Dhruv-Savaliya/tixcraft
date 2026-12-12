import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { configureApp } from '../src/main';

const PASSWORD = 'Secret123!';

describe('Tixcraft API against real PostgreSQL (integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let customerToken: string;
  let customerId: string;

  const http = () => request(app.getHttpServer());
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function login(email: string): Promise<string> {
    const res = await http()
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    return res.body.accessToken as string;
  }

  async function createEvent(over: Record<string, unknown> = {}) {
    const res = await http()
      .post('/api/events')
      .set(bearer(adminToken))
      .send({
        eventCode: `EVT-${Math.random().toString(36).slice(2, 8)}`,
        name: 'Tech Conference',
        venue: 'Ahmedabad',
        category: 'conference',
        startsAt: '2099-01-15T12:00:00Z',
        ticketPriceMinor: 50000,
        seatsAvailable: 5,
        ...over,
      });
    return res;
  }

  const seatsOf = async (id: string) =>
    (await prisma.client.event.findUniqueOrThrow({ where: { id } })).seatsAvailable;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0); // explicit listener: safe for many parallel supertest requests
    prisma = app.get(PrismaService);
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    await prisma.client.$executeRawUnsafe('TRUNCATE TABLE bookings, events, users CASCADE');
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    await prisma.client.user.create({
      data: { email: 'admin@example.com', passwordHash, role: 'ADMIN' },
    });
    const reg = await http()
      .post('/api/auth/register')
      .send({ email: 'Cust@Example.com', password: PASSWORD })
      .expect(201);
    customerId = reg.body.id;
    adminToken = await login('admin@example.com');
    customerToken = await login('cust@example.com');
  });

  it('rejects duplicate email with 409 DUPLICATE_EMAIL', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ email: 'CUST@example.com', password: PASSWORD })
      .expect(409);
    expect(res.body.code).toBe('DUPLICATE_EMAIL');
  });

  it('rejects duplicate event codes on create and update with 409', async () => {
    const first = await createEvent({ eventCode: 'DUP-1' }).then((r) => r.body);
    const dup = await createEvent({ eventCode: ' dup-1 ' });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('DUPLICATE_EVENT_CODE');

    const other = await createEvent({ eventCode: 'OTHER-1' }).then((r) => r.body);
    const { seatsAvailable: _s, id: _i, ...details } = other;
    const upd = await http()
      .put(`/api/events/${other.id}`)
      .set(bearer(adminToken))
      .send({ ...details, eventCode: first.eventCode })
      .expect(409);
    expect(upd.body.code).toBe('DUPLICATE_EVENT_CODE');
  });

  it('lists and searches upcoming events with ANDed, case-insensitive filters', async () => {
    await createEvent({
      eventCode: 'A',
      name: 'Rock Night',
      venue: 'Delhi Arena',
      category: 'Music',
      ticketPriceMinor: 1000,
    });
    await createEvent({
      eventCode: 'B',
      name: 'Tech Summit',
      venue: 'Pune Hall',
      category: 'conference',
      ticketPriceMinor: 9000,
    });
    await prisma.client.event.create({
      data: {
        eventCode: 'PAST',
        name: 'Old Show',
        venue: 'X',
        category: 'music',
        startsAt: new Date('2020-01-01'),
        ticketPriceMinor: 1,
        seatsAvailable: 1,
      },
    });

    const all = await http().get('/api/events').set(bearer(customerToken)).expect(200);
    expect(all.body.map((e: { eventCode: string }) => e.eventCode).sort()).toEqual(['A', 'B']);

    const byName = await http()
      .get('/api/events/search?name=TECH')
      .set(bearer(customerToken))
      .expect(200);
    expect(byName.body).toHaveLength(1);
    const byCategory = await http()
      .get('/api/events/search?category=MUSIC')
      .set(bearer(customerToken))
      .expect(200);
    expect(byCategory.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['A']);
    const byVenue = await http()
      .get('/api/events/search?venue=hall')
      .set(bearer(customerToken))
      .expect(200);
    expect(byVenue.body).toHaveLength(1);
    const byPrice = await http()
      .get('/api/events/search?minPriceMinor=2000&maxPriceMinor=9000')
      .set(bearer(customerToken))
      .expect(200);
    expect(byPrice.body.map((e: { eventCode: string }) => e.eventCode)).toEqual(['B']);
    const none = await http()
      .get('/api/events/search?name=tech&category=music')
      .set(bearer(customerToken))
      .expect(200);
    expect(none.body).toEqual([]);
  });

  it('never oversells: 12 parallel single-ticket bookings on 5 seats yield exactly 5 successes', async () => {
    const event = (await createEvent({ seatsAvailable: 5 })).body;

    const results = await Promise.all(
      Array.from({ length: 12 }, () =>
        http().post(`/api/events/${event.id}/book`).set(bearer(customerToken)).send({ tickets: 1 }),
      ),
    );

    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    expect(
      results.filter((r) => r.status === 409).every((r) => r.body.code === 'INSUFFICIENT_SEATS'),
    ).toBe(true);
    expect(await seatsOf(event.id)).toBe(0);
    expect(await prisma.client.booking.count({ where: { eventId: event.id } })).toBe(5);
  });

  it('rolls back the seat decrement when the booking insert fails', async () => {
    const event = (await createEvent({ seatsAvailable: 5 })).body;
    await prisma.client.user.delete({ where: { id: customerId } }); // token now references a missing user (FK failure)

    const res = await http()
      .post(`/api/events/${event.id}/book`)
      .set(bearer(customerToken))
      .send({ tickets: 2 });

    expect(res.status).toBe(500);
    expect(await seatsOf(event.id)).toBe(5);
  });

  it('snapshots price at booking time and lists only my bookings', async () => {
    const event = (await createEvent({ seatsAvailable: 10, ticketPriceMinor: 50000 })).body;
    const booked = await http()
      .post(`/api/events/${event.id}/book`)
      .set(bearer(customerToken))
      .send({ tickets: 2 })
      .expect(201);
    expect(booked.body).toMatchObject({
      ticketCount: 2,
      totalPriceMinor: 100000,
      status: 'CONFIRMED',
      cancelledAt: null,
    });

    const { seatsAvailable: _s, id: _i, ...details } = event;
    await http()
      .put(`/api/events/${event.id}`)
      .set(bearer(adminToken))
      .send({ ...details, ticketPriceMinor: 99999 })
      .expect(200);

    const mine = await http().get('/api/bookings/me').set(bearer(customerToken)).expect(200);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0].totalPriceMinor).toBe(100000);
    expect(mine.body[0].event.name).toBe('Tech Conference');

    const adminMine = await http().get('/api/bookings/me').set(bearer(adminToken)).expect(200);
    expect(adminMine.body).toEqual([]);
  });

  it('cancels once, restores exactly the reserved seats, and survives parallel cancels', async () => {
    const event = (await createEvent({ seatsAvailable: 10 })).body;
    const booked = (
      await http()
        .post(`/api/events/${event.id}/book`)
        .set(bearer(customerToken))
        .send({ tickets: 3 })
        .expect(201)
    ).body;
    expect(await seatsOf(event.id)).toBe(7);

    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        http().post(`/api/bookings/${booked.id}/cancel`).set(bearer(customerToken)),
      ),
    );

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(
      results.filter((r) => r.status === 409).every((r) => r.body.code === 'ALREADY_CANCELLED'),
    ).toBe(true);
    expect(await seatsOf(event.id)).toBe(10);
    const row = await prisma.client.booking.findUniqueOrThrow({ where: { id: booked.id } });
    expect(row.status).toBe('CANCELLED');
    expect(row.cancelledAt).not.toBeNull();
  });

  it("forbids cancelling someone else's booking (even by an admin)", async () => {
    const event = (await createEvent()).body;
    const booked = (
      await http()
        .post(`/api/events/${event.id}/book`)
        .set(bearer(customerToken))
        .send({ tickets: 1 })
        .expect(201)
    ).body;

    await http().post(`/api/bookings/${booked.id}/cancel`).set(bearer(adminToken)).expect(403);
    expect(await seatsOf(event.id)).toBe(4);
    expect(
      (await prisma.client.booking.findUniqueOrThrow({ where: { id: booked.id } })).status,
    ).toBe('CONFIRMED');
  });

  it('rejects cancelling after the event started', async () => {
    const event = (await createEvent({ seatsAvailable: 5 })).body;
    const booked = (
      await http()
        .post(`/api/events/${event.id}/book`)
        .set(bearer(customerToken))
        .send({ tickets: 1 })
        .expect(201)
    ).body;
    await prisma.client.event.update({
      where: { id: event.id },
      data: { startsAt: new Date(Date.now() - 60_000) },
    });

    const res = await http()
      .post(`/api/bookings/${booked.id}/cancel`)
      .set(bearer(customerToken))
      .expect(409);
    expect(res.body.code).toBe('EVENT_STARTED');
    expect(await seatsOf(event.id)).toBe(4);
  });

  it('soft-delete hides the event, blocks new bookings, and keeps booking history', async () => {
    const event = (await createEvent({ seatsAvailable: 5 })).body;
    await http()
      .post(`/api/events/${event.id}/book`)
      .set(bearer(customerToken))
      .send({ tickets: 1 })
      .expect(201);

    await http().delete(`/api/events/${event.id}`).set(bearer(adminToken)).expect(204);

    expect((await http().get('/api/events').set(bearer(customerToken)).expect(200)).body).toEqual(
      [],
    );
    const blocked = await http()
      .post(`/api/events/${event.id}/book`)
      .set(bearer(customerToken))
      .send({ tickets: 1 })
      .expect(409);
    expect(blocked.body.code).toBe('EVENT_UNAVAILABLE');
    expect(
      (await http().get('/api/bookings/me').set(bearer(customerToken)).expect(200)).body,
    ).toHaveLength(1);
    expect(await prisma.client.event.count({ where: { id: event.id } })).toBe(1);
  });

  it('add-seats increments stock and enforces the capacity cap', async () => {
    const event = (await createEvent({ seatsAvailable: 5 })).body;
    const ok = await http()
      .post(`/api/events/${event.id}/add-seats`)
      .set(bearer(adminToken))
      .send({ seats: 50 })
      .expect(200);
    expect(ok.body.seatsAvailable).toBe(55);

    await http()
      .post(`/api/events/${event.id}/add-seats`)
      .set(bearer(adminToken))
      .send({ seats: 1_000_000 })
      .expect(400);
    expect(await seatsOf(event.id)).toBe(55);
  });
});
