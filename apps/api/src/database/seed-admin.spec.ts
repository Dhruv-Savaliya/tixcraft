import * as bcrypt from 'bcryptjs';
import { ensureAdmin } from './seed-admin';

describe('ensureAdmin', () => {
  it('upserts a normalized ADMIN with a bcrypt hash (never the plain password)', async () => {
    const upsert = jest.fn().mockResolvedValue({ id: 'a1' });

    await ensureAdmin({ user: { upsert } } as never, ' Admin@Example.com ', 'Str0ng-Passw0rd!');

    const args = upsert.mock.calls[0][0];
    expect(args.where).toEqual({ email: 'admin@example.com' });
    expect(args.create.role).toBe('ADMIN');
    expect(args.create.passwordHash).not.toContain('Str0ng');
    expect(await bcrypt.compare('Str0ng-Passw0rd!', args.create.passwordHash)).toBe(true);
    expect(args.update.role).toBe('ADMIN');
  });

  it.each([
    ['', 'Str0ng-Passw0rd!'],
    ['not-an-email', 'Str0ng-Passw0rd!'],
    ['admin@example.com', 'short'],
  ])('refuses invalid credentials (%p)', async (email, password) => {
    const upsert = jest.fn();
    await expect(ensureAdmin({ user: { upsert } } as never, email, password)).rejects.toThrow(
      /ADMIN_EMAIL|ADMIN_PASSWORD/,
    );
    expect(upsert).not.toHaveBeenCalled();
  });
});
