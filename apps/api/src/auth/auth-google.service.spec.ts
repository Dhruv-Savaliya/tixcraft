import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';

const NOW = new Date('2026-12-13T12:00:00Z');
const profile = { sub: 'g-1', email: 'new@example.com', name: 'New Person' };

function setup() {
  const user = { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() };
  const refreshToken = { create: jest.fn().mockResolvedValue({}), updateMany: jest.fn() };
  const prisma = { client: { user, refreshToken } };
  const jwt = new JwtService({ secret: 'x'.repeat(32) });
  const sessions = new SessionService(prisma as never, jwt, () => NOW);
  const service = new AuthService(
    prisma as never,
    sessions,
    {} as never,
    {} as never,
    { get: () => 'https://app.example' } as never,
    () => NOW,
  );
  return { service, user };
}
const row = (over = {}) => ({
  id: 'u1',
  email: 'new@example.com',
  passwordHash: 'h',
  role: 'CUSTOMER',
  name: null,
  emailVerifiedAt: null,
  googleSub: null,
  ...over,
});

describe('AuthService.googleSignIn', () => {
  it('creates a verified CUSTOMER with no password for a brand-new Google user', async () => {
    const { service, user } = setup();
    user.findUnique.mockResolvedValue(null);
    user.create.mockImplementation(({ data }: { data: object }) =>
      Promise.resolve(row({ ...data, id: 'u2' })),
    );

    const session = await service.googleSignIn(profile, null);

    const data = user.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      email: 'new@example.com',
      googleSub: 'g-1',
      role: 'CUSTOMER',
      passwordHash: null,
    });
    expect(data.emailVerifiedAt).toEqual(NOW);
    expect(session.user).toMatchObject({
      role: 'CUSTOMER',
      emailVerified: true,
      hasPassword: false,
      googleLinked: true,
    });
    expect(session.refreshToken).toBeTruthy();
  });

  it('signs a returning user in by the stable subject id, even if their email changed', async () => {
    const { service, user } = setup();
    user.findUnique.mockImplementation(({ where }: { where: { googleSub?: string } }) =>
      Promise.resolve(where.googleSub ? row({ googleSub: 'g-1', email: 'old@example.com' }) : null),
    );
    const session = await service.googleSignIn(profile, null);
    expect(user.create).not.toHaveBeenCalled();
    expect(session.user.email).toBe('old@example.com');
  });

  it('never merges into an existing password account by matching email', async () => {
    const { service, user } = setup();
    user.findUnique.mockImplementation(({ where }: { where: { email?: string } }) =>
      Promise.resolve(where.email ? row({ role: 'ADMIN' }) : null),
    );
    await expect(service.googleSignIn(profile, null)).rejects.toMatchObject({
      status: 409,
      response: { code: 'GOOGLE_EMAIL_EXISTS' },
    });
    expect(user.create).not.toHaveBeenCalled();
    expect(user.update).not.toHaveBeenCalled();
  });

  it('a race on the unique email index is also GOOGLE_EMAIL_EXISTS', async () => {
    const { service, user } = setup();
    user.findUnique.mockResolvedValue(null);
    user.create.mockRejectedValue(Object.assign(new Error('u'), { code: 'P2002' }));
    await expect(service.googleSignIn(profile, null)).rejects.toMatchObject({
      response: { code: 'GOOGLE_EMAIL_EXISTS' },
    });
  });

  it('links Google to the signed-in account when asked to', async () => {
    const { service, user } = setup();
    user.findUnique.mockImplementation(
      ({ where }: { where: { id?: string; googleSub?: string } }) =>
        Promise.resolve(where.id ? row() : null),
    );
    user.update.mockResolvedValue(row({ googleSub: 'g-1' }));
    const session = await service.googleSignIn(profile, 'u1');
    expect(user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { googleSub: 'g-1' } });
    expect(session.user.googleLinked).toBe(true);
  });

  it('refuses to link a Google identity that already belongs to another account', async () => {
    const { service, user } = setup();
    user.findUnique.mockImplementation(
      ({ where }: { where: { id?: string; googleSub?: string } }) =>
        Promise.resolve(where.id ? row() : where.googleSub ? row({ id: 'other' }) : null),
    );
    await expect(service.googleSignIn(profile, 'u1')).rejects.toMatchObject({
      status: 409,
      response: { code: 'GOOGLE_ALREADY_LINKED' },
    });
    expect(user.update).not.toHaveBeenCalled();
  });
});
