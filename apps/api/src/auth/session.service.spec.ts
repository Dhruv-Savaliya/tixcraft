import { createHash } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { SessionService } from './session.service';

const NOW = new Date('2026-12-12T10:00:00.000Z');
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

type TokenRow = {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  user: {
    id: string;
    email: string;
    role: 'CUSTOMER' | 'ADMIN';
    name?: string | null;
    passwordHash?: string | null;
  };
};

function setup(rows: TokenRow[] = []) {
  const refreshToken = {
    create: jest.fn().mockImplementation(({ data }: { data: object }) => Promise.resolve(data)),
    findUnique: jest
      .fn()
      .mockImplementation(({ where }: { where: { tokenHash: string } }) =>
        Promise.resolve(rows.find((r) => r.tokenHash === where.tokenHash) ?? null),
      ),
    // Atomic claim: only succeeds while the row is still unrevoked.
    updateMany: jest.fn().mockImplementation(({ where, data }) => {
      const hits = rows.filter(
        (r) =>
          (where.id === undefined || r.id === where.id) &&
          (where.familyId === undefined || r.familyId === where.familyId) &&
          (where.revokedAt !== null || r.revokedAt === null),
      );
      hits.forEach((r) => (r.revokedAt = data.revokedAt));
      return Promise.resolve({ count: hits.length });
    }),
  };
  const jwt = new JwtService({ secret: 'x'.repeat(32), signOptions: { expiresIn: '15m' } });
  const service = new SessionService({ client: { refreshToken } } as never, jwt, () => NOW);
  return { service, refreshToken, jwt, rows };
}

const user = {
  id: 'u1',
  email: 'a@b.co',
  role: 'CUSTOMER' as const,
  name: null,
  emailVerified: false,
  hasPassword: true,
  googleLinked: false,
};

function storedRow(raw: string, overrides: Partial<TokenRow> = {}): TokenRow {
  return {
    id: 'r1',
    userId: 'u1',
    familyId: 'f1',
    tokenHash: sha256(raw),
    expiresAt: new Date(NOW.getTime() + 60_000),
    revokedAt: null,
    user: { id: 'u1', email: 'a@b.co', role: 'CUSTOMER', name: null, passwordHash: 'h' },
    ...overrides,
  };
}

describe('SessionService.start', () => {
  it('returns a short-lived access JWT and a random refresh token stored only as a hash', async () => {
    const { service, refreshToken, jwt } = setup();

    const session = await service.start(user);

    const payload = await jwt.verifyAsync<{ sub: string; role: string }>(session.accessToken);
    expect(payload).toMatchObject({ sub: 'u1', role: 'CUSTOMER' });
    expect(session.refreshToken.length).toBeGreaterThanOrEqual(43);
    const saved = refreshToken.create.mock.calls[0][0].data;
    expect(saved.tokenHash).toBe(sha256(session.refreshToken));
    expect(JSON.stringify(saved)).not.toContain(session.refreshToken);
    expect(saved.userId).toBe('u1');
    expect(saved.expiresAt.getTime()).toBeGreaterThan(NOW.getTime());
  });

  it('gives every login its own token family', async () => {
    const { service, refreshToken } = setup();
    await service.start(user);
    await service.start(user);
    const families = refreshToken.create.mock.calls.map(([arg]) => arg.data.familyId);
    expect(new Set(families).size).toBe(2);
  });
});

describe('SessionService.rotate', () => {
  it('revokes the presented token and issues a new pair in the same family', async () => {
    const { service, rows, refreshToken } = setup([storedRow('old-token')]);

    const session = await service.rotate('old-token');

    expect(rows[0]?.revokedAt).toEqual(NOW);
    expect(session.refreshToken).not.toBe('old-token');
    expect(session.user).toEqual(user);
    expect(refreshToken.create.mock.calls[0][0].data.familyId).toBe('f1');
  });

  it('rejects an unknown token with a generic 401', async () => {
    const { service } = setup();
    await expect(service.rotate('nope')).rejects.toMatchObject({
      status: 401,
      response: { code: 'UNAUTHENTICATED' },
    });
  });

  it('rejects an expired token', async () => {
    const { service } = setup([storedRow('t', { expiresAt: new Date(NOW.getTime() - 1) })]);
    await expect(service.rotate('t')).rejects.toMatchObject({ status: 401 });
  });

  it('treats reuse of a revoked token as theft: revokes the whole family and rejects', async () => {
    const stolen = storedRow('used', { revokedAt: new Date(NOW.getTime() - 5_000) });
    const sibling = storedRow('live', { id: 'r2' });
    const { service, rows } = setup([stolen, sibling]);

    await expect(service.rotate('used')).rejects.toMatchObject({ status: 401 });

    expect(rows.every((r) => r.revokedAt !== null)).toBe(true);
  });

  it('lets only one of two parallel refreshes win', async () => {
    const { service } = setup([storedRow('t')]);

    const results = await Promise.allSettled([service.rotate('t'), service.rotate('t')]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });
});

describe('SessionService.end', () => {
  it('revokes the whole family and is silent for unknown tokens', async () => {
    const { service, rows } = setup([storedRow('t'), storedRow('t2', { id: 'r2' })]);

    await service.end('t');
    await expect(service.end('unknown')).resolves.toBeUndefined();

    expect(rows.every((r) => r.revokedAt !== null)).toBe(true);
  });
});
