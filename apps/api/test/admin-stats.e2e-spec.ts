import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './create-test-app';

const UUID = '3f2b8c1e-5d4a-4f6b-9a7e-1c2d3e4f5a6b';

describe('GET /admin/stats (e2e, mocked persistence)', () => {
  let app: INestApplication;
  let admin: string;
  let customer: string;
  const event = { count: jest.fn() };
  const booking = { groupBy: jest.fn() };
  const user = { count: jest.fn() };

  beforeAll(async () => {
    app = await createTestApp({ client: { event, booking, user }, isConfigured: () => true });
    const jwt = app.get(JwtService);
    admin = await jwt.signAsync({ sub: UUID, role: 'ADMIN' });
    customer = await jwt.signAsync({ sub: UUID, role: 'CUSTOMER' });
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    event.count.mockResolvedValue(3);
    user.count.mockResolvedValue(9);
    booking.groupBy.mockResolvedValue([]);
  });

  it('is 401 without a token and 403 for a customer, without touching the database', async () => {
    await request(app.getHttpServer()).get('/api/admin/stats').expect(401);
    await request(app.getHttpServer())
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${customer}`)
      .expect(403);
    expect(event.count).not.toHaveBeenCalled();
  });

  it('returns the aggregate numbers to an admin', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);

    expect(res.body).toEqual({
      events: { total: 3, upcoming: 3, soldOut: 3 },
      bookings: { confirmed: 0, cancelled: 0 },
      ticketsSold: 0,
      revenueMinor: 0,
      customers: 9,
    });
  });
});
