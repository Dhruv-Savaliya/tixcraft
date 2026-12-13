import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { configureApp } from '../src/main';

const cookieOf = (res: request.Response): string => {
  const raw = (res.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
  return (raw.find((c) => c.startsWith('tix_rt=')) ?? '').split(';')[0] ?? '';
};

describe('Auth sessions against real PostgreSQL (integration)', () => {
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

  async function freshLogin() {
    await prisma.client.$executeRawUnsafe('TRUNCATE TABLE bookings, events, users CASCADE');
    await http()
      .post('/api/auth/register')
      .send({ email: 's@example.com', password: 'Secret123!' })
      .expect(201);
    return http()
      .post('/api/auth/login')
      .send({ email: 's@example.com', password: 'Secret123!' })
      .expect(200);
  }

  it('stores only a hash, rotates on refresh and refuses the old cookie', async () => {
    const login = await freshLogin();
    const first = cookieOf(login);
    const rows = await prisma.client.refreshToken.findMany();
    expect(rows).toHaveLength(1);
    expect(first).not.toContain(rows[0]?.tokenHash ?? 'x');

    const refreshed = await http().post('/api/auth/refresh').set('Cookie', first).expect(200);
    const second = cookieOf(refreshed);
    expect(second).not.toBe(first);
    expect(refreshed.body.user.email).toBe('s@example.com');
    expect(await prisma.client.refreshToken.count({ where: { revokedAt: null } })).toBe(1);

    await http().post('/api/auth/refresh').set('Cookie', first).expect(401);
  });

  it('replaying a used token revokes the whole family (even the newest token)', async () => {
    const login = await freshLogin();
    const first = cookieOf(login);
    const second = cookieOf(
      await http().post('/api/auth/refresh').set('Cookie', first).expect(200),
    );

    await http().post('/api/auth/refresh').set('Cookie', first).expect(401);

    expect(await prisma.client.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
    await http().post('/api/auth/refresh').set('Cookie', second).expect(401);
  });

  it('lets exactly one of 8 parallel refreshes with the same token succeed', async () => {
    const first = cookieOf(await freshLogin());

    const results = await Promise.all(
      Array.from({ length: 8 }, () => http().post('/api/auth/refresh').set('Cookie', first)),
    );

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 401)).toHaveLength(7);
  });

  it('logout revokes the session', async () => {
    const first = cookieOf(await freshLogin());
    await http().post('/api/auth/logout').set('Cookie', first).expect(204);
    await http().post('/api/auth/refresh').set('Cookie', first).expect(401);
  });

  it('changing the password signs other devices out and the new password works', async () => {
    const login = await freshLogin();
    const otherDevice = cookieOf(login);
    const token = login.body.accessToken as string;

    const changed = await http()
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Secret123!', newPassword: 'Brand-new-pass-1' })
      .expect(200);

    await http().post('/api/auth/refresh').set('Cookie', otherDevice).expect(401);
    await http().post('/api/auth/refresh').set('Cookie', cookieOf(changed)).expect(200);
    await http()
      .post('/api/auth/login')
      .send({ email: 's@example.com', password: 'Secret123!' })
      .expect(401);
    await http()
      .post('/api/auth/login')
      .send({ email: 's@example.com', password: 'Brand-new-pass-1' })
      .expect(200);
  });

  it('stores the display name, returns it at login, and the database refuses a blank name', async () => {
    const login = await freshLogin();
    const token = login.body.accessToken as string;

    const patched = await http()
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '  Asha Patel ' })
      .expect(200);
    expect(patched.body.name).toBe('Asha Patel');

    const again = await http()
      .post('/api/auth/login')
      .send({ email: 's@example.com', password: 'Secret123!' })
      .expect(200);
    expect(again.body.user.name).toBe('Asha Patel');

    await http()
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '   ' })
      .expect(200)
      .expect((res) => expect(res.body.name).toBeNull());

    await expect(
      prisma.client.$executeRawUnsafe(
        "UPDATE users SET name = '   ' WHERE email = 's@example.com'",
      ),
    ).rejects.toThrow();
  });
});
