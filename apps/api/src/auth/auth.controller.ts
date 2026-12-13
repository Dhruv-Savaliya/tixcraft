import { Body, Controller, HttpCode, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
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
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './refresh-cookie';
import { SessionService, type Session } from './session.service';

@ApiTags('auth')
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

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
