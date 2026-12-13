import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { LoginResponse, UserSummary } from '@tixcraft/contracts';
import type { Request, Response } from 'express';
import { AppException } from '../common/errors/app.exception';
import type { AuthenticatedUser } from './auth.types';
import {
  ChangePasswordDto,
  EmailOnlyDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  TokenDto,
  UpdateProfileDto,
} from './auth.dto';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { OriginGuard } from './origin.guard';
import {
  clearOAuthCookie,
  clearRefreshCookie,
  readOAuthCookie,
  readRefreshCookie,
  setOAuthCookie,
  setRefreshCookie,
} from './refresh-cookie';
import { GoogleAuthService } from './google-auth.service';
import type { AppEnv } from '../config/env';
import { SessionService, type Session } from './session.service';

@ApiTags('auth')
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly google: GoogleAuthService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  /** Redirect targets are built only from APP_URL, never from request input (no open redirect). */
  private appUrl(path: string): string {
    return `${this.config.get('APP_URL', { infer: true }).replace(/\/+$/, '')}${path}`;
  }

  @Post('register')
  register(@Body() dto: RegisterDto): Promise<UserSummary> {
    return this.auth.register(dto.email, dto.password);
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    return this.respond(res, await this.auth.login(dto.email, dto.password));
  }

  @Post('verify-email')
  @HttpCode(200)
  verifyEmail(@Body() dto: TokenDto): Promise<{ verified: true }> {
    return this.auth.verifyEmail(dto.token);
  }

  @Post('resend-verification')
  @HttpCode(200)
  async resendVerification(@Body() dto: EmailOnlyDto): Promise<{ message: string }> {
    await this.auth.resendVerification(dto.email);
    return { message: 'If that account needs verification, a new link is on its way.' };
  }

  @Post('forgot-password')
  @HttpCode(200)
  async forgotPassword(@Body() dto: EmailOnlyDto): Promise<{ message: string }> {
    await this.auth.forgotPassword(dto.email);
    return { message: 'If that email has an account, a reset link is on its way.' };
  }

  @Post('reset-password')
  @HttpCode(200)
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<{ message: string }> {
    await this.auth.resetPassword(dto.token, dto.newPassword);
    return { message: 'Password updated. Sign in with your new password.' };
  }

  @Get('google')
  async googleStart(@Res() res: Response): Promise<void> {
    if (!this.google.isConfigured()) {
      return res.redirect(302, this.appUrl('/login?error=GOOGLE_UNAVAILABLE'));
    }
    const { url, cookie } = await this.google.start();
    setOAuthCookie(res, cookie);
    res.redirect(302, url);
  }

  /** Authenticated: starts the flow that attaches Google to the signed-in account. */
  @Post('google/link')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  async googleLink(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ url: string }> {
    if (!this.google.isConfigured()) {
      throw new AppException(
        503,
        'GOOGLE_UNAVAILABLE',
        'Google sign-in is not available right now',
      );
    }
    const { url, cookie } = await this.google.start(user.id);
    setOAuthCookie(res, cookie);
    return { url };
  }

  @Get('google/callback')
  async googleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') providerError: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const cookie = readOAuthCookie(req);
    clearOAuthCookie(res);
    const back = (error: string, path = '/login') =>
      res.redirect(302, this.appUrl(`${path}?error=${encodeURIComponent(error)}`));
    if (providerError || !code || !state) {
      return back(providerError === 'access_denied' ? 'GOOGLE_DENIED' : 'GOOGLE_AUTH_FAILED');
    }
    try {
      const { profile, linkUserId } = await this.google.complete(code, state, cookie);
      const session = await this.auth.googleSignIn(profile, linkUserId);
      // The session travels only in the HttpOnly cookie; the page then calls /auth/refresh.
      setRefreshCookie(res, session.refreshToken);
      res.redirect(
        302,
        this.appUrl(linkUserId ? '/profile?google=linked' : '/auth/google/complete'),
      );
    } catch (error) {
      const code =
        (error as { response?: { code?: string } }).response?.code ?? 'GOOGLE_AUTH_FAILED';
      back(code);
    }
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserSummary> {
    return this.auth.updateProfile(user.id, dto.name);
  }

  @Post('change-password')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    const session = await this.auth.changePassword(user.id, dto.currentPassword, dto.newPassword);
    return this.respond(res, session);
  }

  @Post('refresh')
  @HttpCode(200)
  @UseGuards(OriginGuard)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    const token = readRefreshCookie(req);
    if (!token) {
      throw new AppException(401, 'UNAUTHENTICATED', 'Session expired. Please sign in again');
    }
    try {
      return this.respond(res, await this.sessions.rotate(token));
    } catch (error) {
      clearRefreshCookie(res);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(OriginGuard)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const token = readRefreshCookie(req);
    if (token) {
      await this.sessions.end(token);
    }
    clearRefreshCookie(res);
  }

  /** The refresh token travels only in the HttpOnly cookie, never in the JSON body. */
  private respond(res: Response, session: Session): LoginResponse {
    setRefreshCookie(res, session.refreshToken);
    return { accessToken: session.accessToken, user: session.user };
  }
}
