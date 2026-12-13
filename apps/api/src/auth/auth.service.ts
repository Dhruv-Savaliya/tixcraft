import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import type { UserSummary } from '@tixcraft/contracts';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../database/prisma.service';
import { SessionService, type Session } from './session.service';

const BCRYPT_ROUNDS = 10;
// A real hash of a throwaway value. Comparing against it for unknown emails keeps the response
// time of "no such account" close to "wrong password", so timing does not reveal registered emails.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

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
    const valid = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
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
