import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './create-test-app';

describe('email verification and password recovery (e2e, mocked persistence)', () => {
  let app: INestApplication;
  const user = { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() };
  const emailToken = {
    create: jest.fn(),
    updateMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
  };
  const refreshToken = { updateMany: jest.fn() };
  const client = {
    user,
    emailToken,
    refreshToken,
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  const RAW = 'r'.repeat(43);

  beforeAll(async () => {
    app = await createTestApp({ client, isConfigured: () => true });
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    emailToken.findFirst.mockResolvedValue(null);
    emailToken.create.mockResolvedValue({});
    emailToken.updateMany.mockResolvedValue({ count: 1 });
    user.updateMany.mockResolvedValue({ count: 1 });
    user.update.mockResolvedValue({});
    refreshToken.updateMany.mockResolvedValue({ count: 2 });
  });
  const post = (path: string) => request(app.getHttpServer()).post(`/api/auth/${path}`);
  const validRow = (over = {}) => ({
    id: 't1',
    userId: 'u1',
    purpose: 'VERIFY_EMAIL',
    usedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    ...over,
  });

  it('GET never consumes a verification link (scanners open links)', async () => {
    await request(app.getHttpServer()).get(`/api/auth/verify-email?token=${RAW}`).expect(404);
    expect(emailToken.updateMany).not.toHaveBeenCalled();
  });

  it('POST /verify-email verifies once, then reports the link as used', async () => {
    emailToken.findUnique.mockResolvedValueOnce(validRow());
    await post('verify-email').send({ token: RAW }).expect(200, { verified: true });
    emailToken.findUnique.mockResolvedValueOnce(validRow({ usedAt: new Date() }));
    const res = await post('verify-email').send({ token: RAW }).expect(400);
    expect(res.body.code).toBe('TOKEN_USED');
  });

  it('reports expired and unknown links with distinct codes', async () => {
    emailToken.findUnique.mockResolvedValueOnce(validRow({ expiresAt: new Date(Date.now() - 1) }));
    expect((await post('verify-email').send({ token: RAW }).expect(400)).body.code).toBe(
      'TOKEN_EXPIRED',
    );
    emailToken.findUnique.mockResolvedValueOnce(null);
    expect((await post('verify-email').send({ token: RAW }).expect(400)).body.code).toBe(
      'INVALID_TOKEN',
    );
  });

  it('forgot-password answers identically for a known and an unknown email', async () => {
    user.findUnique.mockResolvedValueOnce({ id: 'u1', email: 'a@b.co', passwordHash: 'h' });
    const known = await post('forgot-password').send({ email: 'a@b.co' }).expect(200);
    user.findUnique.mockResolvedValueOnce(null);
    const unknown = await post('forgot-password').send({ email: 'nobody@b.co' }).expect(200);
    expect(known.body).toEqual(unknown.body);
  });

  it('resend-verification is generic and rejects a malformed email', async () => {
    user.findUnique.mockResolvedValue(null);
    await post('resend-verification').send({ email: 'a@b.co' }).expect(200);
    await post('resend-verification').send({ email: 'nope' }).expect(400);
  });

  it('reset-password consumes the token, changes the hash and revokes sessions', async () => {
    emailToken.findUnique.mockResolvedValueOnce(validRow({ purpose: 'RESET_PASSWORD' }));
    await post('reset-password').send({ token: RAW, newPassword: 'Brand-new-pass-1' }).expect(200);
    expect(user.update).toHaveBeenCalledTimes(1);
    expect(refreshToken.updateMany).toHaveBeenCalledTimes(1);
  });

  it('reset-password rejects weak passwords and unknown fields before consuming anything', async () => {
    await post('reset-password').send({ token: RAW, newPassword: 'short' }).expect(400);
    await post('reset-password')
      .send({ token: RAW, newPassword: 'Brand-new-pass-1', role: 'ADMIN' })
      .expect(400);
    expect(emailToken.findUnique).not.toHaveBeenCalled();
  });

  it('a verification link cannot be used to reset a password', async () => {
    emailToken.findUnique.mockResolvedValueOnce(validRow({ purpose: 'VERIFY_EMAIL' }));
    const res = await post('reset-password')
      .send({ token: RAW, newPassword: 'Brand-new-pass-1' })
      .expect(400);
    expect(res.body.code).toBe('INVALID_TOKEN');
    expect(user.update).not.toHaveBeenCalled();
  });
});
