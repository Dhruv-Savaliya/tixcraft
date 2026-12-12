import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './create-test-app';

const UUID = '3f2b8c1e-5d4a-4f6b-9a7e-1c2d3e4f5a6b';
const row = (n: number) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  eventCode: `EVT-${n}`,
  name: 'Tech Conf',
  venue: 'Ahmedabad',
  category: 'conference',
  startsAt: new Date(`2099-01-0${n}T10:00:00Z`),
  ticketPriceMinor: 50000,
  seatsAvailable: 10,
  deletedAt: null,
});

describe('Events pagination (e2e, server-side, mocked persistence)', () => {
  let app: INestApplication;
  let token: string;
  const event = { findMany: jest.fn() };

  beforeAll(async () => {
    app = await createTestApp({ client: { event }, isConfigured: () => true });
    token = await app.get(JwtService).signAsync({ sub: UUID, role: 'CUSTOMER' });
  });
  afterAll(() => app.close());
  beforeEach(() => jest.resetAllMocks());

  const get = (url: string) =>
    request(app.getHttpServer()).get(url).set('Authorization', `Bearer ${token}`);

  it.each(['/api/events', '/api/events/search'])(
    '%s returns a JSON array and an X-Next-Cursor header only when more rows exist',
    async (path) => {
      event.findMany.mockResolvedValue([row(1), row(2), row(3)]);

      const res = await get(`${path}?limit=2`).expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(2);
      expect(res.headers['x-next-cursor']).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(event.findMany.mock.calls[0][0].take).toBe(3);
    },
  );

  it('omits the header on the last page', async () => {
    event.findMany.mockResolvedValue([row(1)]);
    const res = await get('/api/events?limit=2').expect(200);
    expect(res.headers['x-next-cursor']).toBeUndefined();
  });

  it('feeds the returned cursor back to fetch the next page', async () => {
    event.findMany.mockResolvedValueOnce([row(1), row(2)]);
    const first = await get('/api/events?limit=1').expect(200);
    event.findMany.mockResolvedValueOnce([row(2)]);

    await get(`/api/events?limit=1&cursor=${first.headers['x-next-cursor']}`).expect(200);

    const where = event.findMany.mock.calls[1][0].where;
    expect(JSON.stringify(where)).toContain('2099-01-01T10:00:00.000Z');
  });

  it.each(['0', '101', 'abc', '1.5', '-3'])('rejects limit=%s with 400', async (limit) => {
    const res = await get(`/api/events?limit=${limit}`).expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(event.findMany).not.toHaveBeenCalled();
  });

  it('rejects a malformed cursor with 400', async () => {
    const res = await get('/api/events/search?cursor=garbage').expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('exposes X-Next-Cursor to browsers via CORS', async () => {
    const res = await request(app.getHttpServer())
      .options('/api/events')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'GET');
    expect(res.status).toBeLessThan(300);
    const res2 = await get('/api/events').set('Origin', 'http://localhost:3000');
    expect(res2.headers['access-control-expose-headers']).toContain('X-Next-Cursor');
  });
});
