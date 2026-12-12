import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { AppException } from '../common/errors/app.exception';
import { parseCorsOrigins, type AppEnv } from '../config/env';

/**
 * CSRF defence for cookie-authenticated routes: browsers always send Origin on cross-site POSTs,
 * so a request whose Origin is not on the CORS allowlist is refused before any work is done.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowed: string[];

  constructor(config: ConfigService<AppEnv, true>) {
    this.allowed = parseCorsOrigins(config.get('CORS_ORIGIN', { infer: true }));
  }

  canActivate(context: ExecutionContext): boolean {
    const origin = context.switchToHttp().getRequest<Request>().headers.origin;
    if (origin !== undefined && !this.allowed.includes(origin)) {
      throw new AppException(403, 'FORBIDDEN', 'Origin not allowed');
    }
    return true;
  }
}
