import type { CookieOptions, Request, Response } from 'express';
import { REFRESH_TOKEN_TTL_MS } from './session.service';

export const REFRESH_COOKIE = 'tix_rt';

/** Scoped to /api/auth so the browser sends it only to refresh/logout, never to data routes. */
function options(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
  };
}

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, { ...options(), maxAge: REFRESH_TOKEN_TTL_MS });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, options());
}

export function readRefreshCookie(req: Request): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === REFRESH_COOKIE) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return undefined;
}

export const OAUTH_COOKIE = 'tix_oauth';

/** Short-lived (10 min) state for the Google redirect. Lax so it survives the top-level return. */
export function setOAuthCookie(res: Response, value: string): void {
  res.cookie(OAUTH_COOKIE, value, { ...options(), maxAge: 10 * 60 * 1000 });
}

export function clearOAuthCookie(res: Response): void {
  res.clearCookie(OAUTH_COOKIE, options());
}

export function readOAuthCookie(req: Request): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === OAUTH_COOKIE) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return undefined;
}
