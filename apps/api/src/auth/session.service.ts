import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { UserSummary } from '@tixcraft/contracts';
import { CLOCK, type Clock } from '../common/clock/clock';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../database/prisma.service';

export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: UserSummary;
}

const hashToken = (raw: string): string => createHash('sha256').update(raw).digest('hex');
const unauthenticated = () =>
  new AppException(401, 'UNAUTHENTICATED', 'Session expired. Please sign in again');

/**
 * Issues short-lived access JWTs plus rotating refresh tokens.
 * - Raw refresh tokens are random and never stored; only their SHA-256 hash is.
 * - Each login starts a "family". Refresh revokes the used token and issues the next one.
 * - Presenting an already-revoked token means it was copied, so the whole family is revoked.
 */
@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  start(user: UserSummary): Promise<Session> {
    return this.issue(user, randomUUID());
  }

  async rotate(rawToken: string): Promise<Session> {
    const record = await this.prisma.client.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { user: true },
    });
    if (!record) {
      throw unauthenticated();
    }
    const now = this.now();
    if (record.revokedAt) {
      await this.revokeFamily(record.familyId, now);
      throw unauthenticated();
    }
    if (record.expiresAt <= now) {
      throw unauthenticated();
    }
    // Atomic claim: a single UPDATE ... WHERE revoked_at IS NULL, so two parallel refreshes
    // with the same token cannot both succeed.
    const claim = await this.prisma.client.refreshToken.updateMany({
      where: { id: record.id, revokedAt: null },
      data: { revokedAt: now },
    });
    if (claim.count !== 1) {
      await this.revokeFamily(record.familyId, now);
      throw unauthenticated();
    }
    const { id, email, role, name } = record.user;
    return this.issue({ id, email, role, name: name ?? null }, record.familyId);
  }

  async end(rawToken: string): Promise<void> {
    const record = await this.prisma.client.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
    });
    if (record) {
      await this.revokeFamily(record.familyId, this.now());
    }
  }

  private async issue(user: UserSummary, familyId: string): Promise<Session> {
    const refreshToken = randomBytes(32).toString('base64url');
    await this.prisma.client.refreshToken.create({
      data: {
        userId: user.id,
        familyId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(this.now().getTime() + REFRESH_TOKEN_TTL_MS),
      },
    });
    const accessToken = await this.jwt.signAsync({ sub: user.id, role: user.role });
    return { accessToken, refreshToken, user };
  }

  private async revokeFamily(familyId: string, at: Date): Promise<void> {
    await this.prisma.client.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: at },
    });
  }
}
