import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { ApiError } from '@portfolio/shared';
import type { CookieOptions, Request, Response } from 'express';
import { AuthService, SESSION_MAX_AGE_MS } from './auth.service';

const COOKIE_NAME = 'session';
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env['NODE_ENV'] === 'production',
  path: '/',
};

const readToken = (request: Request) =>
  request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1);

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: { email?: unknown; password?: unknown } | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { email, password } = body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new BadRequestException({
        code: 'auth.missing_fields',
        message: 'email and password are required',
      } satisfies ApiError);
    }
    const { token, user } = await this.auth.login(email, password);
    response.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: SESSION_MAX_AGE_MS });
    return user;
  }

  @Get('me')
  async me(@Req() request: Request) {
    const token = readToken(request);
    const user = token ? await this.auth.findUser(token) : null;
    if (!user) {
      throw new UnauthorizedException({
        code: 'auth.not_authenticated',
        message: 'Not authenticated',
      } satisfies ApiError);
    }
    return user;
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = readToken(request);
    if (token) await this.auth.logout(token);
    response.clearCookie(COOKIE_NAME, cookieOptions);
  }
}
