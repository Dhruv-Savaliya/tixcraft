import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './create-test-app';

describe('Auth rate limiting (e2e, mocked persistence)', () => {
  let app: INestApplication;
  const user = { create: jest.fn(), findUnique: jest.fn() };

  beforeAll(async () => {
    app = await createTestApp({ client: { user }, isConfigured: () => true });
  });
  afterAll(() => app.close());

  it('answers 429 RATE_LIMITED in the error envelope after 10 login attempts a minute', async () => {
    user.findUnique.mockResolvedValue(null);
    const attempt = () =>
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'a@b.co', password: 'whatever1' });

    for (let i = 0; i < 10; i++) {
      expect((await attempt()).status).toBe(401);
    }
    const blocked = await attempt();

    expect(blocked.status).toBe(429);
    expect(blocked.body).toMatchObject({ statusCode: 429, code: 'RATE_LIMITED' });
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('does not rate limit data routes', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
  });
});
