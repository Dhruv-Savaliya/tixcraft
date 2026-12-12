import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { createTestApp } from './create-test-app';

const UUID = '3f2b8c1e-5d4a-4f6b-9a7e-1c2d3e4f5a6b';

describe('Bookings API validation & auth (e2e, mocked persistence)', () => {
  let app: INestApplication;
  let token: string;
  const tx = { $transaction: jest.fn(), booking: { findMany: jest.fn() } };

  beforeAll(async () => {
    app = await createTestApp({ client: tx, isConfigured: () => true });
    token = await app.get(JwtService).signAsync({ sub: UUID, role: 'CUSTOMER' });
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ['post', `/api/events/${UUID}/book`],
    ['get', '/api/bookings/me'],
    ['post', `/api/bookings/${UUID}/cancel`],
  ] as const)('%s %s without a token is 401', async (method, url) => {
    await request(app.getHttpServer())[method](url).expect(401);
  });

  it.each([[0], [-1], [1.5], ['2'], [null], [undefined]])(
    'rejects tickets=%p with 400 before touching the database',
    async (tickets) => {
      const res = await request(app.getHttpServer())
        .post(`/api/events/${UUID}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets })
        .expect(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(tx.$transaction).not.toHaveBeenCalled();
    },
  );

  it('rejects malformed ids with 400', async () => {
    await request(app.getHttpServer())
      .post('/api/events/nope/book')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/bookings/nope/cancel')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });
});
