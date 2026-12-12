import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import type { UserSummary } from '@tixcraft/contracts';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../database/prisma.service';
import { SessionService, type Session } from './session.service';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
  ) {}

  async register(email: string, password: string): Promise<UserSummary> {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      // Role is never taken from the client: public registration always yields CUSTOMER.
      const user = await this.prisma.client.user.create({
        data: { email: normalizeEmail(email), passwordHash, role: 'CUSTOMER' },
      });
      return toSummary(user);
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new AppException(409, 'DUPLICATE_EMAIL', 'An account with this email already exists');
      }
      throw error;
    }
  }

  async login(email: string, password: string): Promise<Session> {
    const user = await this.prisma.client.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
    const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !valid) {
      throw new AppException(401, 'UNAUTHENTICATED', 'Invalid email or password');
    }
    return this.sessions.start(toSummary(user));
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toSummary(user: { id: string; email: string; role: string }): UserSummary {
  return { id: user.id, email: user.email, role: user.role as UserSummary['role'] };
}
