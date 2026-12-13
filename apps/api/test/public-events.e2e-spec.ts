import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './create-test-app';

const row = {
  id: '3f2b8c1e-5d4a-4f6b-9a7e-1c2d3e4f5a6b',
  eventCode: 'EVT-001',
  name: 'Tech Conf',
  venue: 'Ahmedabad',
  category: 'conference',
  startsAt: new Date('2099-01-15T12:00:00Z'),
  ticketPriceMinor: 50000,
  seatsAvailable: 100,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('Public event discovery (e2e, mocked persistence)', () => {
  let app: INestApplication;
  const event = { findMany: jest.fn() };

  beforeAll(async () => {
    app = await createTestApp({ client: { event }, isConfigured: () => true });
  });
  afterAll(() => app.close());
  beforeEach(() => jest.resetAllMocks());
  const http = () => request(app.getHttpServer());

  it('lists upcoming events without a token and exposes only presentation fields', async () => {
    event.findMany.mockResolvedValue([row]);
    const res = await http().get('/api/public/events').expect(200);
    expect(res.body).toHaveLength(1);
    expect(Object.keys(res.body[0]).sort()).toEqual(
      [
        'category',
        'eventCode',
        'id',
        'name',
        'seatsAvailable',
        'startsAt',
        'ticketPriceMinor',
        'venue',
      ].sort(),
    );
  });

  it('keeps the assessment endpoints protected for guests', async () => {
    await http().get('/api/events').expect(401);
    await http().get('/api/events/search').expect(401);
  });

  it('rejects an invalid limit', async () => {
    await http().get('/api/public/events?limit=0').expect(400);
  });
});
