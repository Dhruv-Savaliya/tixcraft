import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { AppException } from '../common/errors/app.exception';
import type { AuthenticatedUser } from './auth.types';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new AppException(401, 'UNAUTHENTICATED', 'Authentication required');
    }
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; role: AuthenticatedUser['role'] }>(
        token,
      );
      request.user = { id: payload.sub, role: payload.role };
      return true;
    } catch {
      throw new AppException(401, 'UNAUTHENTICATED', 'Invalid or expired token');
    }
  }
}
