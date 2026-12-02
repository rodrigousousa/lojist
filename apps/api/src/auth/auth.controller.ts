import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService, SessionTokens } from './auth.service';
import { AllowInactiveSubscription, AnyAuthenticated, CurrentUser, Public } from '../common/decorators';
import { ChangePasswordDto, LoginDto } from '../common/dto';
import { AuthenticatedUser } from '../common/request-context';
import { APP_CONFIG, AppConfig } from '../config';

const REFRESH_COOKIE = 'lojist_rt';
const COOKIE_PATH = '/api/auth';

/**
 * Web: o refresh token trafega apenas em cookie httpOnly (não acessível por JS).
 * Mobile: envie o header `x-client-type: mobile` para receber o refresh token
 * no corpo e armazená-lo no armazenamento seguro do dispositivo.
 */
@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private isMobile(req: Request) {
    return req.headers['x-client-type'] === 'mobile';
  }

  private respond(req: Request, res: Response, tokens: SessionTokens) {
    if (this.isMobile(req)) {
      return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, refreshExpiresAt: tokens.refreshExpiresAt };
    }
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      httpOnly: true,
      secure: this.config.cookieSecure,
      sameSite: 'strict',
      path: COOKIE_PATH,
      expires: tokens.refreshExpiresAt,
    });
    return { accessToken: tokens.accessToken };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const tokens = await this.auth.login(dto.email, dto.password, this.auth.currentMeta());
    return this.respond(req, res, tokens);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token: string | undefined = req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken;
    if (!token) throw new UnauthorizedException('Sessão expirada. Faça login novamente.');
    const tokens = await this.auth.refresh(token, this.auth.currentMeta());
    return this.respond(req, res, tokens);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken);
    res.clearCookie(REFRESH_COOKIE, { path: COOKIE_PATH });
  }

  @ApiBearerAuth()
  @AnyAuthenticated()
  @AllowInactiveSubscription()
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.me(user);
  }

  @ApiBearerAuth()
  @AnyAuthenticated()
  @AllowInactiveSubscription()
  @Post('change-password')
  @HttpCode(204)
  async changePassword(@CurrentUser() user: AuthenticatedUser, @Body() dto: ChangePasswordDto) {
    await this.auth.changePassword(user, dto.currentPassword, dto.newPassword);
  }
}
