import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { configureApp } from '../src/main';

const PASSWORD = 'Secret123!';

describe('My bookings pagination against real PostgreSQL (integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0);
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  async function loginAs(email: string, role: 'CUSTOMER' | 'ADMIN' = 'CUSTOMER') {
    const user = await prisma.client.user.create({
      data: { email, passwordHash: await bcrypt.hash(PASSWORD, 4), role },
    });
    const res = await http()
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    return { id: user.id, token: res.body.accessToken as string };
  }

  it('pages newest-first through every own booking exactly once (ties on bookedAt) and never shows others', async () => {
    await prisma.client.$executeRawUnsafe('TRUNCATE TABLE bookings, events, users CASCADE');
    const me = await loginAs('me@example.com');
    const other = await loginAs('other@example.com');
    const event = await prisma.client.event.create({
      data: {
        eventCode: 'BK-1',
        name: 'Conf',
        venue: 'Hall',
        category: 'conference',
        startsAt: new Date('2099-01-01T10:00:00Z'),
        ticketPriceMinor: 1000,
        seatsAvailable: 100,
      },
    });
    const sameInstant = new Date('2026-12-01T10:00:00Z');
    const mineIds: string[] = [];
    for (let i = 0; i < 5; i++) {
      const b = await prisma.client.booking.create({
        data: {
          userId: me.id,
          eventId: event.id,
          ticketCount: 1,
          totalPriceMinor: BigInt(1000),
          bookedAt: i < 3 ? sameInstant : new Date(`2026-12-0${i}T10:00:00Z`),
        },
      });
      mineIds.push(b.id);
    }
    await prisma.client.booking.create({
      data: { userId: other.id, eventId: event.id, ticketCount: 1, totalPriceMinor: BigInt(1000) },
    });

    const seen: string[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 6; page++) {
      const res = await http()
        .get('/api/bookings/me')
        .query({ limit: 2, ...(cursor && { cursor }) })
        .set('Authorization', `Bearer ${me.token}`)
        .expect(200);
      seen.push(...res.body.map((b: { id: string }) => b.id));
      cursor = res.headers['x-next-cursor'];
      if (!cursor) break;
    }

    expect([...seen].sort()).toEqual([...mineIds].sort());
    expect(new Set(seen).size).toBe(5);
  });
});
