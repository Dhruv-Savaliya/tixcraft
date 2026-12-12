import * as bcrypt from 'bcryptjs';
import type { PrismaClient } from '../generated/prisma/client';

const MIN_PASSWORD_LENGTH = 8;

/** Idempotently creates (or re-asserts) the admin account from operator-supplied credentials. */
export async function ensureAdmin(
  client: Pick<PrismaClient, 'user'>,
  email: string | undefined,
  password: string | undefined,
): Promise<void> {
  const normalized = (email ?? '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) {
    throw new Error('ADMIN_EMAIL must be set to a valid email address');
  }
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD must be set (minimum ${MIN_PASSWORD_LENGTH} characters)`);
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await client.user.upsert({
    where: { email: normalized },
    create: { email: normalized, passwordHash, role: 'ADMIN' },
    update: { passwordHash, role: 'ADMIN' },
  });
}
