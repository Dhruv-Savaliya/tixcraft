import type { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { createTestApp } from './create-test-app';

const COOKIE = 'tix_rt';

describe('Auth sessions (e2e, mocked persistence)', () => {
  let app: INestApplication;
  const user = { create: jest.fn(), findUnique: jest.fn() };
  const refreshToken = { create: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn() };

  beforeAll(async () => {
    app = await createTestApp({ client: { user, refreshToken }, isConfigured: () => true });
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
    refreshToken.create.mockResolvedValue({});
  });

  const cookieOf = (res: request.Response): string =>
    ((res.headers['set-cookie'] as unknown as string[] | undefined) ?? []).find((c) =>
      c.startsWith(`${COOKIE}=`),
    ) ?? '';

  async function login() {
    const passwordHash = await bcrypt.hash('Secret123!', 4);
    user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'a@b.co',
      passwordHash,
      role: 'CUSTOMER',
    });
    return request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'a@b.co', password: 'Secret123!' })
      .then((r) => r);
  }

  it('login keeps the body contract and sets an HttpOnly refresh cookie', async () => {
    const res = await login();
    expect(res.status).toBe(200);

    expect(Object.keys(res.body).sort()).toEqual(['accessToken', 'user']);
    const cookie = cookieOf(res);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\/api\/auth/);
    expect(cookie).toMatch(/Max-Age=604800/);
    expect(res.text).not.toContain('refreshToken');
  });

  it('POST /auth/refresh without a cookie returns 401', async () => {
    const res = await request(app.getHttpServer()).post('/api/auth/refresh').expect(401);
    expect(res.body.code).toBe('UNAUTHENTICATED');
  });

  it('POST /auth/refresh rotates: new access token and a new cookie', async () => {
    const future = new Date(Date.now() + 60_000);
    refreshToken.findUnique.mockResolvedValue({
      id: 'r1',
      familyId: 'f1',
      revokedAt: null,
      expiresAt: future,
      user: { id: 'u1', email: 'a@b.co', role: 'CUSTOMER' },
    });
    refreshToken.updateMany.mockResolvedValue({ count: 1 });

    const res = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', `${COOKIE}=old-token`)
      .expect(200);

    expect(res.body.user).toMatchObject({
      id: 'u1',
      email: 'a@b.co',
      role: 'CUSTOMER',
      name: null,
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(res.body.user).not.toHaveProperty('googleSub');
    expect(typeof res.body.accessToken).toBe('string');
    expect(cookieOf(res)).not.toContain('old-token');
    expect(cookieOf(res)).toMatch(/HttpOnly/i);
  });

  it('refresh and logout reject a foreign Origin (CSRF defence) without touching the database', async () => {
    for (const path of ['/api/auth/refresh', '/api/auth/logout']) {
      const res = await request(app.getHttpServer())
        .post(path)
        .set('Origin', 'https://evil.example')
        .set('Cookie', `${COOKIE}=t`)
        .expect(403);
      expect(res.body.code).toBe('FORBIDDEN');
    }
    expect(refreshToken.findUnique).not.toHaveBeenCalled();
  });

  it('POST /auth/logout revokes the family, clears the cookie and returns 204', async () => {
    refreshToken.findUnique.mockResolvedValue({ id: 'r1', familyId: 'f1' });
    refreshToken.updateMany.mockResolvedValue({ count: 1 });

    const res = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `${COOKIE}=t`)
      .expect(204);

    expect(refreshToken.updateMany).toHaveBeenCalled();
    expect(cookieOf(res)).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/);
  });

  it('POST /auth/logout is idempotent without a cookie', async () => {
    await request(app.getHttpServer()).post('/api/auth/logout').expect(204);
  });
});
