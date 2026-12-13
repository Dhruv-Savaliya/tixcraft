import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library';
import { AppException } from '../common/errors/app.exception';
import type { AppEnv } from '../config/env';

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string | null;
}

interface OAuthState {
  state: string;
  nonce: string;
  verifier: string;
  linkUserId: string | null;
}

const fail = (code: string, message: string) => new AppException(400, code, message);

/**
 * Google sign-in with the authorization-code flow. Everything the callback must check
 * (state, nonce, PKCE verifier, who started a link) lives in a short-lived signed HttpOnly cookie,
 * so the server stays stateless. The id token is verified by google-auth-library (signature,
 * issuer, audience, expiry); we add nonce and verified-email checks.
 */
@Injectable()
export class GoogleAuthService {
  constructor(
    private readonly config: ConfigService<AppEnv, true>,
    private readonly jwt: JwtService,
  ) {}

  isConfigured(): boolean {
    return !!(
      this.config.get('GOOGLE_CLIENT_ID', { infer: true }) &&
      this.config.get('GOOGLE_CLIENT_SECRET', { infer: true }) &&
      this.config.get('GOOGLE_CALLBACK_URL', { infer: true })
    );
  }

  private client(): OAuth2Client {
    return new OAuth2Client({
      clientId: this.config.get('GOOGLE_CLIENT_ID', { infer: true }),
      clientSecret: this.config.get('GOOGLE_CLIENT_SECRET', { infer: true }),
      redirectUri: this.config.get('GOOGLE_CALLBACK_URL', { infer: true }),
    });
  }

  // A different secret from access tokens, so this cookie can never be replayed as a bearer token.
  private cookieSecret(): string {
    return `${this.config.get('JWT_SECRET', { infer: true })}:oauth`;
  }

  async start(linkUserId?: string): Promise<{ url: string; cookie: string }> {
    const client = this.client();
    const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync();
    const payload: OAuthState = {
      state: randomBytes(24).toString('base64url'),
      nonce: randomBytes(24).toString('base64url'),
      verifier: codeVerifier,
      linkUserId: linkUserId ?? null,
    };
    const url = new URL(
      client.generateAuthUrl({
        scope: ['openid', 'email', 'profile'],
        state: payload.state,
        code_challenge: codeChallenge,
        code_challenge_method: CodeChallengeMethod.S256,
        prompt: 'select_account',
      }),
    );
    url.searchParams.set('nonce', payload.nonce);
    const cookie = await this.jwt.signAsync(payload, {
      secret: this.cookieSecret(),
      expiresIn: '10m',
    });
    return { url: url.toString(), cookie };
  }

  async complete(
    code: string,
    state: string,
    cookie: string | undefined,
  ): Promise<{ profile: GoogleProfile; linkUserId: string | null }> {
    const saved = await this.readCookie(cookie);
    const a = Buffer.from(state ?? '');
    const b = Buffer.from(saved.state);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw fail('GOOGLE_STATE_INVALID', 'The sign-in request could not be verified. Try again.');
    }
    try {
      const client = this.client();
      const { tokens } = await client.getToken({ code, codeVerifier: saved.verifier });
      if (!tokens.id_token) throw new Error('no id_token');
      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: this.config.get('GOOGLE_CLIENT_ID', { infer: true }),
      });
      const claims = ticket.getPayload();
      if (!claims?.sub || !claims.email || claims.nonce !== saved.nonce) {
        throw new Error('claims invalid');
      }
      if (claims.email_verified !== true) {
        throw fail('GOOGLE_EMAIL_UNVERIFIED', 'Google says this email address is not verified.');
      }
      return {
        profile: {
          sub: claims.sub,
          email: claims.email.trim().toLowerCase(),
          name: claims.name?.trim() || null,
        },
        linkUserId: saved.linkUserId,
      };
    } catch (error) {
      if (error instanceof AppException) throw error;
      throw fail('GOOGLE_AUTH_FAILED', 'Google sign-in failed. Try again.');
    }
  }

  private async readCookie(cookie: string | undefined): Promise<OAuthState> {
    try {
      if (!cookie) throw new Error('missing');
      return await this.jwt.verifyAsync<OAuthState>(cookie, { secret: this.cookieSecret() });
    } catch {
      throw fail('GOOGLE_STATE_INVALID', 'The sign-in request expired. Try again.');
    }
  }
}
