import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import type { UserSummary } from '@tixcraft/contracts';
import { CLOCK, type Clock } from '../common/clock/clock';
import { AppException } from '../common/errors/app.exception';
import type { AppEnv } from '../config/env';
import { PrismaService } from '../database/prisma.service';
import { MailService, type MailMessage } from '../mail/mail.service';
import {
  googleAccountNoticeEmail,
  resetPasswordEmail,
  verifyEmailEmail,
} from '../mail/mail.templates';
import { EmailTokenService } from './email-token.service';
import type { GoogleProfile } from './google-auth.service';
import { SessionService, type Session } from './session.service';
import { toUserSummary } from './user-summary';

const BCRYPT_ROUNDS = 10;
// A real hash of a throwaway value. Comparing against it for unknown emails keeps the response
// time of "no such account" close to "wrong password", so timing does not reveal registered emails.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly tokens: EmailTokenService,
    private readonly mail: MailService,
    private readonly config: ConfigService<AppEnv, true>,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  private get appUrl(): string {
    return this.config.get('APP_URL', { infer: true }).replace(/\/+$/, '');
  }

  /** Mail is best effort: the data is already committed, so a provider outage is only logged. */
  private async trySend(to: string, build: () => Omit<MailMessage, 'to'>): Promise<void> {
    try {
      await this.mail.send({ to, ...build() });
    } catch (error) {
      this.logger.warn(`Email not sent: ${(error as Error).message}`);
    }
  }

  private async sendVerification(user: { id: string; email: string; name?: string | null }) {
    try {
      const token = await this.tokens.issue(user.id, 'VERIFY_EMAIL');
      await this.trySend(user.email, () => verifyEmailEmail(this.appUrl, token, user.name ?? null));
    } catch (error) {
      this.logger.warn(`Verification email failed: ${(error as Error).message}`);
    }
  }

  async register(email: string, password: string): Promise<UserSummary> {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      // Role is never taken from the client: public registration always yields CUSTOMER.
      const user = await this.prisma.client.user.create({
        data: { email: normalizeEmail(email), passwordHash, role: 'CUSTOMER' },
      });
      await this.sendVerification(user);
      return toUserSummary(user);
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new AppException(409, 'DUPLICATE_EMAIL', 'An account with this email already exists');
      }
      throw error;
    }
  }

  /** Sets the display name for the signed-in user; blank clears it. */
  async updateProfile(userId: string, name: string): Promise<UserSummary> {
    const user = await this.prisma.client.user.update({
      where: { id: userId },
      data: { name: name.trim() || null },
    });
    return toUserSummary(user);
  }

  async login(email: string, password: string): Promise<Session> {
    const user = await this.prisma.client.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
    // Google-only accounts have no hash: compare against the dummy so they fail like any bad login.
    const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) {
      throw new AppException(401, 'UNAUTHENTICATED', 'Invalid email or password');
    }
    return this.sessions.start(toUserSummary(user));
  }

  /**
   * Verifies the current password, stores the new hash and revokes every refresh token in one
   * transaction (other devices are signed out), then starts a fresh session for this device.
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<Session> {
    const user = await this.prisma.client.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new AppException(401, 'UNAUTHENTICATED', 'Session expired. Please sign in again');
    }
    if (!user.passwordHash || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      // 400, not 401: the frontend treats 401 as "session expired" and would sign the user out.
      throw new AppException(400, 'VALIDATION_ERROR', 'Current password is incorrect');
    }
    if (currentPassword === newPassword) {
      throw new AppException(
        400,
        'VALIDATION_ERROR',
        'New password must be different from the current one',
      );
    }
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await this.prisma.client.$transaction([
      this.prisma.client.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.client.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    return this.sessions.start(toUserSummary(user));
  }

  /** Consumes a verification link (POST only, so mail scanners that open GET links change nothing). */
  async verifyEmail(token: string): Promise<{ verified: true }> {
    const userId = await this.tokens.consume(token, 'VERIFY_EMAIL');
    await this.prisma.client.user.updateMany({
      where: { id: userId, emailVerifiedAt: null },
      data: { emailVerifiedAt: this.now() },
    });
    return { verified: true };
  }

  /** Always resolves the same way, so it cannot be used to discover registered emails. */
  async resendVerification(email: string): Promise<void> {
    const user = await this.prisma.client.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
    if (!user || user.emailVerifiedAt) return;
    if (await this.tokens.recentlyIssued(user.id, 'VERIFY_EMAIL')) return;
    await this.sendVerification(user);
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.client.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
    if (!user) return;
    if (!user.passwordHash) {
      // Google-only: no password exists to reset, and we never create one through email.
      await this.trySend(user.email, () => googleAccountNoticeEmail(this.appUrl));
      return;
    }
    if (await this.tokens.recentlyIssued(user.id, 'RESET_PASSWORD')) return;
    try {
      const token = await this.tokens.issue(user.id, 'RESET_PASSWORD');
      await this.trySend(user.email, () =>
        resetPasswordEmail(this.appUrl, token, user.name ?? null),
      );
    } catch (error) {
      this.logger.warn(`Reset email failed: ${(error as Error).message}`);
    }
  }

  /** Claims the token first (atomic), then swaps the hash and signs every device out. */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const userId = await this.tokens.consume(token, 'RESET_PASSWORD');
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const now = this.now();
    await this.prisma.client.$transaction([
      this.prisma.client.user.update({ where: { id: userId }, data: { passwordHash } }),
      // Opening the reset link proves control of the inbox.
      this.prisma.client.user.updateMany({
        where: { id: userId, emailVerifiedAt: null },
        data: { emailVerifiedAt: now },
      }),
      this.prisma.client.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
  }

  /**
   * Google identity -> session. Accounts are matched by the stable subject id only. A matching
   * email on a password account is NOT merged (that would let anyone who controls a Google address
   * take over an existing account); the user must sign in and link Google while authenticated.
   * Google users are always CUSTOMER and never receive roles from OAuth data.
   */
  async googleSignIn(profile: GoogleProfile, linkUserId: string | null): Promise<Session> {
    const db = this.prisma.client;
    const owner = await db.user.findUnique({ where: { googleSub: profile.sub } });

    if (linkUserId) {
      const me = await db.user.findUnique({ where: { id: linkUserId } });
      if (!me)
        throw new AppException(401, 'UNAUTHENTICATED', 'Session expired. Please sign in again');
      if (owner && owner.id !== me.id) {
        throw new AppException(
          409,
          'GOOGLE_ALREADY_LINKED',
          'That Google account is already linked to another Tixcraft account.',
        );
      }
      const linked = await db.user.update({
        where: { id: me.id },
        data: { googleSub: profile.sub },
      });
      return this.sessions.start(toUserSummary(linked));
    }

    if (owner) return this.sessions.start(toUserSummary(owner));

    const clash = new AppException(
      409,
      'GOOGLE_EMAIL_EXISTS',
      'An account with this email already exists. Sign in with your password, then link Google from your account page.',
    );
    if (await db.user.findUnique({ where: { email: profile.email } })) throw clash;
    try {
      const created = await db.user.create({
        data: {
          email: profile.email,
          name: profile.name?.slice(0, 80) ?? null,
          passwordHash: null,
          googleSub: profile.sub,
          emailVerifiedAt: this.now(),
          role: 'CUSTOMER',
        },
      });
      return this.sessions.start(toUserSummary(created));
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') throw clash;
      throw error;
    }
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
