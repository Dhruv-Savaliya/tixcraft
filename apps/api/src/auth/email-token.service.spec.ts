import { createHash } from 'node:crypto';
import { EmailTokenService } from './email-token.service';

const NOW = new Date('2026-12-13T12:00:00Z');
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

function setup() {
  const emailToken = {
    create: jest.fn().mockResolvedValue({}),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
  };
  const prisma = { client: { emailToken } };
  return { service: new EmailTokenService(prisma as never, () => NOW), emailToken };
}

describe('EmailTokenService.issue', () => {
  it('stores only a hash, with a 30 minute expiry for verification, and voids older links', async () => {
    const { service, emailToken } = setup();
    const raw = await service.issue('u1', 'VERIFY_EMAIL');

    expect(raw.length).toBeGreaterThanOrEqual(40);
    const data = emailToken.create.mock.calls[0][0].data;
    expect(data.tokenHash).toBe(sha(raw));
    expect(JSON.stringify(data)).not.toContain(raw);
    expect(data.expiresAt).toEqual(new Date(NOW.getTime() + 30 * 60_000));
    expect(emailToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', purpose: 'VERIFY_EMAIL', usedAt: null },
      data: { usedAt: NOW },
    });
  });

  it('reset tokens last 15 minutes', async () => {
    const { service, emailToken } = setup();
    await service.issue('u1', 'RESET_PASSWORD');
    expect(emailToken.create.mock.calls[0][0].data.expiresAt).toEqual(
      new Date(NOW.getTime() + 15 * 60_000),
    );
  });
});

describe('EmailTokenService.consume', () => {
  const row = (over = {}) => ({
    id: 't1',
    userId: 'u1',
    purpose: 'VERIFY_EMAIL',
    usedAt: null,
    expiresAt: new Date(NOW.getTime() + 60_000),
    ...over,
  });

  it('claims a valid token with one conditional update and returns the user id', async () => {
    const { service, emailToken } = setup();
    emailToken.findUnique.mockResolvedValue(row());
    await expect(service.consume('raw', 'VERIFY_EMAIL')).resolves.toBe('u1');
    expect(emailToken.findUnique).toHaveBeenCalledWith({ where: { tokenHash: sha('raw') } });
    expect(emailToken.updateMany).toHaveBeenCalledWith({
      where: { id: 't1', usedAt: null },
      data: { usedAt: NOW },
    });
  });

  it.each([
    ['unknown', null, 'INVALID_TOKEN'],
    ['wrong purpose', row({ purpose: 'RESET_PASSWORD' }), 'INVALID_TOKEN'],
    ['already used', row({ usedAt: NOW }), 'TOKEN_USED'],
    ['expired', row({ expiresAt: new Date(NOW.getTime() - 1) }), 'TOKEN_EXPIRED'],
  ])('rejects a %s token', async (_n, found, code) => {
    const { service, emailToken } = setup();
    emailToken.findUnique.mockResolvedValue(found);
    await expect(service.consume('raw', 'VERIFY_EMAIL')).rejects.toMatchObject({
      status: 400,
      response: { code },
    });
    expect(emailToken.updateMany).not.toHaveBeenCalled();
  });

  it('a lost race (another request claimed it first) is TOKEN_USED', async () => {
    const { service, emailToken } = setup();
    emailToken.findUnique.mockResolvedValue(row());
    emailToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.consume('raw', 'VERIFY_EMAIL')).rejects.toMatchObject({
      response: { code: 'TOKEN_USED' },
    });
  });
});
