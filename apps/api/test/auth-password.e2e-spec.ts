import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { createTestApp } from './create-test-app';

const UUID = '3f2b8c1e-5d4a-4f6b-9a7e-1c2d3e4f5a6b';

describe('POST /auth/change-password (e2e, mocked persistence)', () => {
  let app: INestApplication;
  let token: string;
  const user = { findUnique: jest.fn(), update: jest.fn() };
  const refreshToken = { create: jest.fn(), updateMany: jest.fn() };
  const client = {
    user,
    refreshToken,
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };

  beforeAll(async () => {
    app = await createTestApp({ client, isConfigured: () => true });
    token = await app.get(JwtService).signAsync({ sub: UUID, role: 'CUSTOMER' });
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    jest.clearAllMocks();
    const passwordHash = await bcrypt.hash('Secret123!', 4);
    user.findUnique.mockResolvedValue({
      id: UUID,
      email: 'a@b.co',
      passwordHash,
      role: 'CUSTOMER',
    });
    user.update.mockResolvedValue({});
    refreshToken.create.mockResolvedValue({});
    refreshToken.updateMany.mockResolvedValue({ count: 1 });
  });

  const post = () => request(app.getHttpServer()).post('/api/auth/change-password');

  it('requires a signed-in user', async () => {
    await post()
      .send({ currentPassword: 'Secret123!', newPassword: 'Brand-new-pass-1' })
      .expect(401);
  });

  it.each([
    [{ currentPassword: 'Secret123!' }],
    [{ currentPassword: 'Secret123!', newPassword: 'short' }],
    [{ currentPassword: 'Secret123!', newPassword: 'x'.repeat(73) }],
    [{ currentPassword: 'Secret123!', newPassword: 'Brand-new-pass-1', role: 'ADMIN' }],
  ])('rejects invalid body %j with 400 before any work', async (body) => {
    const res = await post().set('Authorization', `Bearer ${token}`).send(body).expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(user.update).not.toHaveBeenCalled();
  });

  it('changes the password, rotates the session cookie and keeps the body contract', async () => {
    const res = await post()
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Secret123!', newPassword: 'Brand-new-pass-1' })
      .expect(200);

    expect(Object.keys(res.body).sort()).toEqual(['accessToken', 'user']);
    const cookies = (res.headers['set-cookie'] as unknown as string[]) ?? [];
    expect(cookies.some((c) => c.startsWith('tix_rt=') && /HttpOnly/i.test(c))).toBe(true);
    expect(res.text).not.toContain('passwordHash');
    expect(user.update).toHaveBeenCalledTimes(1);
  });

  it('a wrong current password is a 400, not a 401 (a 401 would sign the user out)', async () => {
    const res = await post()
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'not-the-password', newPassword: 'Brand-new-pass-1' })
      .expect(400);
    expect(res.body.message).toBe('Current password is incorrect');
    expect(user.update).not.toHaveBeenCalled();
  });
});
