import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { configureApp } from '../src/main';

const PASSWORD = 'Secret123!';

describe('Events pagination and locking against real PostgreSQL (integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: string;
  const http = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${admin}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0);
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    await prisma.client.$executeRawUnsafe('TRUNCATE TABLE bookings, events, users CASCADE');
    await prisma.client.user.create({
      data: {
        email: 'admin@example.com',
        passwordHash: await bcrypt.hash(PASSWORD, 4),
        role: 'ADMIN',
      },
    });
    const res = await http()
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: PASSWORD })
      .expect(200);
    admin = res.body.accessToken;
  });

  const create = (code: string, startsAt: string) =>
    http()
      .post('/api/events')
      .set(auth())
      .send({
        eventCode: code,
        name: `Event ${code}`,
        venue: 'Ahmedabad',
        category: 'conference',
        startsAt,
        ticketPriceMinor: 1000,
        seatsAvailable: 5,
      })
      .expect(201);

  it('walks every page exactly once, even when startsAt ties (id tie-breaker)', async () => {
    const created = await Promise.all(
      ['A', 'B', 'C', 'D', 'E'].map((c) => create(`P-${c}`, '2099-01-15T12:00:00Z')),
    );
    const expected = created.map((r) => r.body.id as string).sort();

    const seen: string[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 5; page++) {
      const res = await http()
        .get('/api/events')
        .query({ limit: 2, ...(cursor && { cursor }) })
        .set(auth())
        .expect(200);
      seen.push(...res.body.map((e: { id: string }) => e.id));
      cursor = res.headers['x-next-cursor'];
      if (!cursor) break;
    }

    expect(seen).toEqual(expected);
  });

  it('search is paginated server-side and keeps its filters', async () => {
    await Promise.all(['1', '2', '3'].map((c) => create(`S-${c}`, '2099-02-01T10:00:00Z')));

    const res = await http()
      .get('/api/events/search')
      .query({ name: 'event s-', limit: 2 })
      .set(auth())
      .expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.headers['x-next-cursor']).toBeDefined();
  });

  it('a parallel update and delete both finish and leave a consistent row', async () => {
    const { body } = await create('RACE-1', '2099-03-01T10:00:00Z');

    const [update, del] = await Promise.all([
      http().put(`/api/events/${body.id}`).set(auth()).send({
        eventCode: 'RACE-1',
        name: 'Renamed',
        venue: 'Surat',
        category: 'conference',
        startsAt: '2099-03-01T10:00:00Z',
        ticketPriceMinor: 2000,
      }),
      http().delete(`/api/events/${body.id}`).set(auth()),
    ]);

    expect([200, 409]).toContain(update.status); // 409 EVENT_UNAVAILABLE if the delete won
    expect(del.status).toBe(204);
    const row = await prisma.client.event.findUniqueOrThrow({ where: { id: body.id } });
    expect(row.deletedAt).not.toBeNull();
  });
});
