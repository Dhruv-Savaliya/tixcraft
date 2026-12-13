import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './create-test-app';

const USER = '3f2b8c1e-5d4a-4f6b-9a7e-1c2d3e4f5a6b';
const row = (n: number) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  userId: USER,
  eventId: '00000000-0000-4000-8000-0000000000aa',
  ticketCount: 1,
  totalPriceMinor: BigInt(1000),
  bookedAt: new Date(`2026-12-0${n}T10:00:00Z`),
  status: 'CONFIRMED',
  cancelledAt: null,
  event: {
    id: '00000000-0000-4000-8000-0000000000aa',
    eventCode: 'EVT-1',
    name: 'Conf',
    venue: 'Hall',
    startsAt: new Date('2099-01-01T10:00:00Z'),
  },
});

describe('GET /bookings/me pagination (e2e, server-side, mocked persistence)', () => {
  let app: INestApplication;
  let token: string;
  const booking = { findMany: jest.fn() };

  beforeAll(async () => {
    app = await createTestApp({ client: { booking }, isConfigured: () => true });
    token = await app.get(JwtService).signAsync({ sub: USER, role: 'CUSTOMER' });
  });
  afterAll(() => app.close());
  beforeEach(() => jest.resetAllMocks());

  const get = (url: string) =>
    request(app.getHttpServer()).get(url).set('Authorization', `Bearer ${token}`);

  it('returns an array plus X-Next-Cursor when more rows exist, scoped to the token user', async () => {
    booking.findMany.mockResolvedValue([row(3), row(2), row(1)]);

    const res = await get('/api/bookings/me?limit=2').expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.headers['x-next-cursor']).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(JSON.stringify(booking.findMany.mock.calls[0][0].where)).toContain(USER);
  });

  it('rejects a client-supplied userId and omits the header on the last page', async () => {
    booking.findMany.mockResolvedValue([row(1)]);

    const res = await get('/api/bookings/me?limit=5&userId=someone-else').expect(400);

    expect(res.body.code).toBe('VALIDATION_ERROR');
    booking.findMany.mockResolvedValue([row(1)]);
    const ok = await get('/api/bookings/me?limit=5').expect(200);
    expect(ok.headers['x-next-cursor']).toBeUndefined();
  });

  it.each(['0', '101', 'abc', '1.5'])('rejects limit=%s with 400', async (limit) => {
    await get(`/api/bookings/me?limit=${limit}`).expect(400);
    expect(booking.findMany).not.toHaveBeenCalled();
  });

  it('rejects a malformed cursor with 400', async () => {
    const res = await get('/api/bookings/me?cursor=garbage').expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('passes a valid status filter to the query and rejects an unknown one with 400', async () => {
    booking.findMany.mockResolvedValue([]);

    await get('/api/bookings/me?status=CANCELLED').expect(200);
    expect(JSON.stringify(booking.findMany.mock.calls[0][0].where)).toContain('CANCELLED');

    booking.findMany.mockClear();
    const bad = await get('/api/bookings/me?status=PENDING').expect(400);
    expect(bad.body.code).toBe('VALIDATION_ERROR');
    expect(booking.findMany).not.toHaveBeenCalled();
  });
});
