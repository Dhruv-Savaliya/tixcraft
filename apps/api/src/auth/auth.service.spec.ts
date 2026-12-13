import { JwtService } from '@nestjs/jwt';

import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';

// Pass-through mock so the test can count password comparisons.
jest.mock('bcryptjs', () => {
  const actual = jest.requireActual<typeof import('bcryptjs')>('bcryptjs');
  return { ...actual, compare: jest.fn(actual.compare) };
});

type UserRow = { id: string; email: string; passwordHash: string; role: 'CUSTOMER' | 'ADMIN' };

function setup() {
  const user = { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() };
  const refreshToken = { create: jest.fn().mockResolvedValue({}), updateMany: jest.fn() };
  const prisma = {
    client: {
      user,
      refreshToken,
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    },
  };
  const jwt = new JwtService({ secret: 'x'.repeat(32), signOptions: { expiresIn: '15m' } });
  const sessions = new SessionService(prisma as never, jwt, () => new Date());
  const tokens = {
    issue: jest.fn().mockResolvedValue('t'),
    consume: jest.fn(),
    recentlyIssued: jest.fn(),
  };
  const mail = { send: jest.fn().mockResolvedValue(true) };
  const config = { get: () => 'https://app.example' };
  const service = new AuthService(
    prisma as never,
    sessions,
    tokens as never,
    mail as never,
    config as never,
    () => new Date(),
  );
  return { service, user, refreshToken, jwt };
}

describe('AuthService.register', () => {
  it('normalizes email, hashes the password and always creates a CUSTOMER', async () => {
    const { service, user } = setup();
    user.create.mockImplementation(({ data }: { data: Omit<UserRow, 'id'> }) =>
      Promise.resolve({ id: 'u1', ...data }),
    );

    const result = await service.register('  Alice@Example.COM ', 'Secret123!');

    expect(result).toEqual({
      id: 'u1',
      email: 'alice@example.com',
      role: 'CUSTOMER',
      name: null,
      emailVerified: false,
      hasPassword: true,
      googleLinked: false,
    });
    const data = user.create.mock.calls[0][0].data;
    expect(data.role).toBe('CUSTOMER');
    expect(data.passwordHash).not.toBe('Secret123!');
    expect(await bcrypt.compare('Secret123!', data.passwordHash)).toBe(true);
  });

  it('rejects a duplicate email with 409 DUPLICATE_EMAIL', async () => {
    const { service, user } = setup();
    user.create.mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }));

    await expect(service.register('a@b.co', 'Secret123!')).rejects.toMatchObject({
      status: 409,
      response: { code: 'DUPLICATE_EMAIL' },
    });
  });
});

describe('AuthService.login', () => {
  async function seeded() {
    const ctx = setup();
    const passwordHash = await bcrypt.hash('Secret123!', 4);
    ctx.user.findUnique.mockImplementation(({ where }: { where: { email: string } }) =>
      Promise.resolve(
        where.email === 'a@b.co'
          ? { id: 'u1', email: 'a@b.co', passwordHash, role: 'ADMIN' }
          : null,
      ),
    );
    return ctx;
  }

  it('returns a verifiable JWT and the user without a password hash', async () => {
    const { service, jwt } = await seeded();

    const result = await service.login('A@B.co', 'Secret123!');

    expect(result.user).toEqual({
      id: 'u1',
      email: 'a@b.co',
      role: 'ADMIN',
      name: null,
      emailVerified: false,
      hasPassword: true,
      googleLinked: false,
    });
    const payload = await jwt.verifyAsync<{ sub: string; role: string }>(result.accessToken);
    expect(payload).toMatchObject({ sub: 'u1', role: 'ADMIN' });
  });

  it.each([
    ['wrong password', 'a@b.co', 'nope-nope-1'],
    ['unknown email', 'zzz@b.co', 'Secret123!'],
  ])('gives the same generic 401 for %s', async (_label, email, password) => {
    const { service } = await seeded();

    await expect(service.login(email, password)).rejects.toMatchObject({
      status: 401,
      response: { code: 'UNAUTHENTICATED', message: 'Invalid email or password' },
    });
  });

  it('still compares against a dummy hash for an unknown email, so timing does not reveal accounts', async () => {
    const { service } = await seeded();
    const compare = bcrypt.compare as unknown as jest.Mock;
    compare.mockClear();

    await expect(service.login('zzz@b.co', 'Secret123!')).rejects.toMatchObject({ status: 401 });

    expect(compare).toHaveBeenCalledTimes(1);
  });
});

describe('AuthService.changePassword', () => {
  async function withUser() {
    const ctx = setup();
    const passwordHash = await bcrypt.hash('Secret123!', 4);
    ctx.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'a@b.co',
      passwordHash,
      role: 'CUSTOMER',
    });
    ctx.user.update.mockResolvedValue({});
    ctx.refreshToken.updateMany.mockResolvedValue({ count: 2 });
    return ctx;
  }

  it('stores a new hash, revokes every session and starts a fresh one for this device', async () => {
    const { service, user, refreshToken } = await withUser();

    const session = await service.changePassword('u1', 'Secret123!', 'Brand-new-pass-1');

    const saved = user.update.mock.calls[0][0].data.passwordHash as string;
    expect(await bcrypt.compare('Brand-new-pass-1', saved)).toBe(true);
    expect(refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(session.user).toEqual({
      id: 'u1',
      email: 'a@b.co',
      role: 'CUSTOMER',
      name: null,
      emailVerified: false,
      hasPassword: true,
      googleLinked: false,
    });
    expect(typeof session.refreshToken).toBe('string');
  });

  it('rejects a wrong current password with 400 and changes nothing', async () => {
    const { service, user, refreshToken } = await withUser();

    await expect(
      service.changePassword('u1', 'wrong-pass-1', 'Brand-new-pass-1'),
    ).rejects.toMatchObject({
      status: 400,
      response: { code: 'VALIDATION_ERROR', message: 'Current password is incorrect' },
    });
    expect(user.update).not.toHaveBeenCalled();
    expect(refreshToken.updateMany).not.toHaveBeenCalled();
  });

  it('rejects reusing the current password', async () => {
    const { service, user } = await withUser();

    await expect(service.changePassword('u1', 'Secret123!', 'Secret123!')).rejects.toMatchObject({
      status: 400,
      response: { code: 'VALIDATION_ERROR' },
    });
    expect(user.update).not.toHaveBeenCalled();
  });
});

describe('AuthService.updateProfile', () => {
  const row = { id: 'u1', email: 'a@b.co', role: 'CUSTOMER' };

  it('trims the name, stores it and returns the updated summary', async () => {
    const { service, user } = setup();
    user.update.mockResolvedValue({ ...row, name: 'Asha Patel' });

    const result = await service.updateProfile('u1', '  Asha Patel  ');

    expect(user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { name: 'Asha Patel' } });
    expect(result).toMatchObject({ id: 'u1', email: 'a@b.co', name: 'Asha Patel' });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('stores null when the name is cleared or only whitespace', async () => {
    const { service, user } = setup();
    user.update.mockResolvedValue({ ...row, name: null });

    await service.updateProfile('u1', '   ');

    expect(user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { name: null } });
  });
});
