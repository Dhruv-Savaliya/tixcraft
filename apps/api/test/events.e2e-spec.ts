import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './create-test-app';

const UUID = '3f2b8c1e-5d4a-4f6b-9a7e-1c2d3e4f5a6b';
const body = {
  eventCode: 'EVT-001',
  name: 'Tech Conf',
  venue: 'Ahmedabad',
  category: 'conference',
  startsAt: '2099-01-15T12:00:00Z',
  ticketPriceMinor: 50000,
  seatsAvailable: 100,
};

describe('Events API authorization & validation (e2e, mocked persistence)', () => {
  let app: INestApplication;
  let admin: string;
  let customer: string;
  const event = {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  };

  beforeAll(async () => {
    const tx = { event, $queryRaw: jest.fn().mockResolvedValue([]) };
    app = await createTestApp({
      client: { event, $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) },
      isConfigured: () => true,
    });
    const jwt = app.get(JwtService);
    admin = await jwt.signAsync({ sub: UUID, role: 'ADMIN' });
    customer = await jwt.signAsync({ sub: UUID, role: 'CUSTOMER' });
  });
  afterAll(() => app.close());
  beforeEach(() => jest.resetAllMocks());

  const http = () => request(app.getHttpServer());

  it.each([
    ['get', '/api/events'],
    ['get', '/api/events/search'],
    ['post', '/api/events'],
    ['put', `/api/events/${UUID}`],
    ['delete', `/api/events/${UUID}`],
    ['post', `/api/events/${UUID}/add-seats`],
  ] as const)('%s %s without a token is 401', async (method, url) => {
    await http()[method](url).expect(401);
  });

  it.each([
    ['post', '/api/events'],
    ['put', `/api/events/${UUID}`],
    ['delete', `/api/events/${UUID}`],
    ['post', `/api/events/${UUID}/add-seats`],
  ] as const)('%s %s as CUSTOMER is 403 and writes nothing', async (method, url) => {
    const req = http()[method](url);
    const res = await req.set('Authorization', `Bearer ${customer}`).send(body).expect(403);
    expect(res.body.code).toBe('FORBIDDEN');
    expect(event.create).not.toHaveBeenCalled();
    expect(event.update).not.toHaveBeenCalled();
  });

  it('admin create with negative seats / blank name / unknown field is 400', async () => {
    for (const bad of [
      { ...body, seatsAvailable: -1 },
      { ...body, name: '   ' },
      { ...body, ticketPriceMinor: 1.5 },
      { ...body, extra: true },
    ]) {
      await http()
        .post('/api/events')
        .set('Authorization', `Bearer ${admin}`)
        .send(bad)
        .expect(400);
    }
    expect(event.create).not.toHaveBeenCalled();
  });

  it('admin delete returns 204 with no body', async () => {
    event.findUnique.mockResolvedValue({ id: UUID, deletedAt: null });
    event.update.mockResolvedValue({});
    const res = await http()
      .delete(`/api/events/${UUID}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(204);
    expect(res.text).toBe('');
  });

  it('invalid UUID path param is 400, invalid add-seats body is 400', async () => {
    await http()
      .put('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${admin}`)
      .send(body)
      .expect(400);
    await http()
      .post(`/api/events/${UUID}/add-seats`)
      .set('Authorization', `Bearer ${admin}`)
      .send({ seats: 0 })
      .expect(400);
    await http()
      .post(`/api/events/${UUID}/add-seats`)
      .set('Authorization', `Bearer ${admin}`)
      .send({ seats: 1.5 })
      .expect(400);
  });

  it('search rejects a reversed price range with 400 and accepts valid filters', async () => {
    await http()
      .get('/api/events/search?minPriceMinor=500&maxPriceMinor=100')
      .set('Authorization', `Bearer ${customer}`)
      .expect(400);
    event.findMany.mockResolvedValue([]);
    await http()
      .get('/api/events/search?name=tech&minPriceMinor=100')
      .set('Authorization', `Bearer ${customer}`)
      .expect(200, []);
  });
});
