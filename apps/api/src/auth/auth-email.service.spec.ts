import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';

const NOW = new Date('2026-12-13T12:00:00Z');

function setup() {
  const user = {
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn().mockResolvedValue({}),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const refreshToken = { create: jest.fn().mockResolvedValue({}), updateMany: jest.fn() };
  const prisma = {
    client: {
      user,
      refreshToken,
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    },
  };
  const tokens = {
    issue: jest.fn().mockResolvedValue('raw-token'),
    consume: jest.fn().mockResolvedValue('u1'),
    recentlyIssued: jest.fn().mockResolvedValue(false),
  };
  const mail = { send: jest.fn().mockResolvedValue(true) };
  const config = { get: (k: string) => (k === 'APP_URL' ? 'https://app.example' : undefined) };
  const jwt = new JwtService({ secret: 'x'.repeat(32) });
  const sessions = new SessionService(prisma as never, jwt, () => NOW);
  const service = new AuthService(
    prisma as never,
    sessions,
    tokens as never,
    mail as never,
    config as never,
    () => NOW,
  );
  return { service, user, refreshToken, tokens, mail };
}

const row = (over = {}) => ({
  id: 'u1',
  email: 'a@b.co',
  passwordHash: 'h',
  role: 'CUSTOMER',
  name: null,
  emailVerifiedAt: null,
  googleSub: null,
  ...over,
});

describe('registration sends a verification email', () => {
  it('creates the user, then emails a verify link built from APP_URL', async () => {
    const { service, user, tokens, mail } = setup();
    user.create.mockResolvedValue(row());
    const result = await service.register('A@B.co', 'Secret123!');

    expect(result).toMatchObject({ email: 'a@b.co', role: 'CUSTOMER', emailVerified: false });
    expect(tokens.issue).toHaveBeenCalledWith('u1', 'VERIFY_EMAIL');
    expect(mail.send.mock.calls[0][0]).toMatchObject({ to: 'a@b.co' });
    expect(mail.send.mock.calls[0][0].html).toContain(
      'https://app.example/verify-email?token=raw-token',
    );
  });

  it('still succeeds when the mail provider is down', async () => {
    const { service, user, mail } = setup();
    user.create.mockResolvedValue(row());
    mail.send.mockRejectedValue(new Error('down'));
    await expect(service.register('a@b.co', 'Secret123!')).resolves.toMatchObject({ id: 'u1' });
  });
});

describe('verifyEmail', () => {
  it('consumes the token and marks the account verified once', async () => {
    const { service, user, tokens } = setup();
    await expect(service.verifyEmail('raw')).resolves.toEqual({ verified: true });
    expect(tokens.consume).toHaveBeenCalledWith('raw', 'VERIFY_EMAIL');
    expect(user.updateMany).toHaveBeenCalledWith({
      where: { id: 'u1', emailVerifiedAt: null },
      data: { emailVerifiedAt: NOW },
    });
  });

  it('propagates expired or used tokens without touching the user', async () => {
    const { service, user, tokens } = setup();
    tokens.consume.mockRejectedValue(Object.assign(new Error('x'), { status: 400 }));
    await expect(service.verifyEmail('raw')).rejects.toMatchObject({ status: 400 });
    expect(user.updateMany).not.toHaveBeenCalled();
  });
});

describe('resendVerification', () => {
  it('sends a new link to an unverified account', async () => {
    const { service, user, mail } = setup();
    user.findUnique.mockResolvedValue(row());
    await service.resendVerification('A@b.co');
    expect(mail.send).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['unknown email', null, false],
    ['already verified', row({ emailVerifiedAt: NOW }), false],
    ['inside the cooldown', row(), true],
  ])('sends nothing (and reveals nothing) for %s', async (_n, found, recent) => {
    const { service, user, mail, tokens } = setup();
    user.findUnique.mockResolvedValue(found);
    tokens.recentlyIssued.mockResolvedValue(recent);
    await expect(service.resendVerification('a@b.co')).resolves.toBeUndefined();
    expect(mail.send).not.toHaveBeenCalled();
  });
});

describe('forgotPassword', () => {
  it('emails a reset link to a password account', async () => {
    const { service, user, tokens, mail } = setup();
    user.findUnique.mockResolvedValue(row());
    await service.forgotPassword('a@b.co');
    expect(tokens.issue).toHaveBeenCalledWith('u1', 'RESET_PASSWORD');
    expect(mail.send.mock.calls[0][0].html).toContain('/reset-password?token=raw-token');
  });

  it('a Google-only account gets a notice, never a reset link', async () => {
    const { service, user, tokens, mail } = setup();
    user.findUnique.mockResolvedValue(row({ passwordHash: null, googleSub: 'g1' }));
    await service.forgotPassword('a@b.co');
    expect(tokens.issue).not.toHaveBeenCalled();
    expect(mail.send.mock.calls[0][0].html).not.toContain('reset-password');
  });

  it('unknown emails and cooldown hits send nothing and do not throw', async () => {
    const { service, user, mail, tokens } = setup();
    user.findUnique.mockResolvedValue(null);
    await expect(service.forgotPassword('x@y.co')).resolves.toBeUndefined();
    user.findUnique.mockResolvedValue(row());
    tokens.recentlyIssued.mockResolvedValue(true);
    await service.forgotPassword('a@b.co');
    expect(mail.send).not.toHaveBeenCalled();
  });
});

describe('resetPassword', () => {
  it('consumes the token, stores a new hash and revokes every session', async () => {
    const { service, user, refreshToken } = setup();
    await service.resetPassword('raw', 'Brand-new-pass-1');
    const hash = user.update.mock.calls[0][0].data.passwordHash;
    expect(await bcrypt.compare('Brand-new-pass-1', hash)).toBe(true);
    expect(refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', revokedAt: null },
      data: { revokedAt: NOW },
    });
  });

  it('changes nothing when the token is bad', async () => {
    const { service, user, tokens } = setup();
    tokens.consume.mockRejectedValue(Object.assign(new Error('x'), { status: 400 }));
    await expect(service.resetPassword('raw', 'Brand-new-pass-1')).rejects.toBeDefined();
    expect(user.update).not.toHaveBeenCalled();
  });
});

describe('login for accounts without a password', () => {
  it('rejects a Google-only account with the generic message', async () => {
    const { service, user } = setup();
    user.findUnique.mockResolvedValue(row({ passwordHash: null, googleSub: 'g1' }));
    await expect(service.login('a@b.co', 'anything1')).rejects.toMatchObject({ status: 401 });
  });
});
