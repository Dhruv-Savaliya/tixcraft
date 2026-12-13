import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../common/clock/clock';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../database/prisma.service';

export type TokenPurpose = 'VERIFY_EMAIL' | 'RESET_PASSWORD';

const TTL_MS: Record<TokenPurpose, number> = {
  VERIFY_EMAIL: 30 * 60_000,
  RESET_PASSWORD: 15 * 60_000,
};
/** Minimum gap between two emails of the same kind to the same account. */
export const RESEND_COOLDOWN_MS = 60_000;

const hash = (raw: string): string => createHash('sha256').update(raw).digest('hex');
const bad = (code: string, message: string) => new AppException(400, code, message);

/** Single-use, hashed, expiring tokens for links sent by email. */
@Injectable()
export class EmailTokenService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  /** Creates a token, voiding any earlier unused one for the same user and purpose. */
  async issue(userId: string, purpose: TokenPurpose): Promise<string> {
    const now = this.now();
    const raw = randomBytes(32).toString('base64url');
    await this.prisma.client.emailToken.updateMany({
      where: { userId, purpose, usedAt: null },
      data: { usedAt: now },
    });
    await this.prisma.client.emailToken.create({
      data: {
        userId,
        purpose,
        tokenHash: hash(raw),
        expiresAt: new Date(now.getTime() + TTL_MS[purpose]),
      },
    });
    return raw;
  }

  /** True when an email of this kind was already issued within the cooldown. */
  async recentlyIssued(userId: string, purpose: TokenPurpose): Promise<boolean> {
    const last = await this.prisma.client.emailToken.findFirst({
      where: { userId, purpose },
      orderBy: { createdAt: 'desc' },
    });
    return !!last && this.now().getTime() - last.createdAt.getTime() < RESEND_COOLDOWN_MS;
  }

  /** Atomically claims the token and returns its user id. Reads never consume (GET-safe). */
  async consume(raw: string, purpose: TokenPurpose): Promise<string> {
    const row = await this.prisma.client.emailToken.findUnique({ where: { tokenHash: hash(raw) } });
    if (!row || row.purpose !== purpose) {
      throw bad('INVALID_TOKEN', 'This link is not valid. Request a new one.');
    }
    if (row.usedAt) {
      throw bad('TOKEN_USED', 'This link has already been used or replaced. Request a new one.');
    }
    if (row.expiresAt <= this.now()) {
      throw bad('TOKEN_EXPIRED', 'This link has expired. Request a new one.');
    }
    const claim = await this.prisma.client.emailToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: this.now() },
    });
    if (claim.count !== 1) {
      throw bad('TOKEN_USED', 'This link has already been used or replaced. Request a new one.');
    }
    return row.userId;
  }
}
