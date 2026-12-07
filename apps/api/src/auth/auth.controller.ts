import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { CookieOptions, Response } from 'express';
import { env } from '../env.js';
import { loginSchema, type LoginDto } from './auth.schema.js';
import { AuthService } from './auth.service.js';
import {
  AUTH_COOKIE,
  SESSION_SECONDS,
  type AuthRequest,
} from './auth.types.js';
import { Public } from './public.decorator.js';

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.COOKIE_SECURE,
  path: '/',
};

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(204)
  async login(
    @Body({ schema: loginSchema }) { email, senha }: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = await this.auth.login(email, senha);
    response.cookie(AUTH_COOKIE, token, {
      ...cookieOptions,
      maxAge: SESSION_SECONDS * 1000,
    });
  }

  // Público para que um cookie expirado ainda possa ser limpo.
  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(AUTH_COOKIE, cookieOptions);
  }

  @Get('me')
  me(@Req() request: AuthRequest) {
    return request.user;
  }
}
