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
  UseGuards,
} from '@nestjs/common';
import {
  ApiError,
  DISPLAY_NAME_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  ErrorCode,
  isLanguage,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@portfolio/shared';
import type { CookieOptions, Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { AuthService, SESSION_MAX_AGE_MS } from './auth.service';
import {
  AuthThrottlerGuard,
  LOGIN_LIMIT,
  REGISTER_LIMIT,
  VERIFY_EMAIL_LIMIT,
} from './auth.throttle';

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

// Deliberately simple: only a confirmation email could prove that an address exists.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+$/;

const badRequest = (code: ErrorCode, message: string) =>
  new BadRequestException({ code, message } satisfies ApiError);

const isValidPassword = (password: string) =>
  password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH;

const setSessionCookie = (response: Response, token: string) =>
  response.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: SESSION_MAX_AGE_MS });

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // Open to everyone. The answer is always the same; the result is sent by email.
  @Post('register')
  @HttpCode(202)
  @UseGuards(AuthThrottlerGuard)
  @Throttle(REGISTER_LIMIT)
  async register(
    @Body()
    body:
      | { email?: unknown; displayName?: unknown; password?: unknown; language?: unknown }
      | undefined,
  ) {
    const { email, displayName, password, language } = body ?? {};
    if (
      typeof email !== 'string' ||
      typeof displayName !== 'string' ||
      typeof password !== 'string'
    ) {
      throw badRequest('auth.missing_fields', 'email, displayName and password are required');
    }

    // The frontend checks these rules too, but the API must not rely on it.
    const address = email.trim();
    if (address.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(address)) {
      throw badRequest('auth.invalid_email', 'email is not a valid address');
    }
    const name = displayName.trim();
    if (!name || name.length > DISPLAY_NAME_MAX_LENGTH) {
      throw badRequest(
        'auth.invalid_display_name',
        `displayName needs 1 to ${DISPLAY_NAME_MAX_LENGTH} characters`,
      );
    }
    if (!isValidPassword(password)) {
      throw badRequest(
        'auth.invalid_new_password',
        `password needs ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
      );
    }

    // The language of the emails. Anything unknown means English.
    await this.auth.register(address, name, password, isLanguage(language) ? language : 'en');
  }

  @Post('verify-email')
  @HttpCode(204)
  @UseGuards(AuthThrottlerGuard)
  @Throttle(VERIFY_EMAIL_LIMIT)
  async verifyEmail(@Body() body: { email?: unknown; code?: unknown } | undefined) {
    const { email, code } = body ?? {};
    if (typeof email !== 'string' || typeof code !== 'string') {
      throw badRequest('auth.missing_fields', 'email and code are required');
    }
    await this.auth.verifyEmail(email, code);
  }

  @Post('login')
  @UseGuards(AuthThrottlerGuard)
  @Throttle(LOGIN_LIMIT)
  @HttpCode(200)
  async login(
    @Body() body: { email?: unknown; password?: unknown } | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { email, password } = body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw badRequest('auth.missing_fields', 'email and password are required');
    }
    const { token, user } = await this.auth.login(email, password);
    setSessionCookie(response, token);
    return user;
  }

  @Get('me')
  async me(@Req() request: Request) {
    return (await this.requireSession(request)).user;
  }

  @Post('password')
  @HttpCode(204)
  async changePassword(
    @Body() body: { currentPassword?: unknown; newPassword?: unknown } | undefined,
    @Req() request: Request,
  ) {
    const { token, user } = await this.requireSession(request);
    const { currentPassword, newPassword } = body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      throw badRequest('auth.missing_fields', 'currentPassword and newPassword are required');
    }
    // The frontend checks this too, but the API must not rely on it.
    if (!isValidPassword(newPassword)) {
      throw badRequest(
        'auth.invalid_new_password',
        `newPassword needs ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
      );
    }
    await this.auth.changePassword(user.id, token, currentPassword, newPassword);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = readToken(request);
    if (token) await this.auth.logout(token);
    response.clearCookie(COOKIE_NAME, cookieOptions);
  }

  // Returns the logged-in user or answers with 401.
  private async requireSession(request: Request) {
    const token = readToken(request);
    const user = token ? await this.auth.findUser(token) : null;
    if (!token || !user) {
      throw new UnauthorizedException({
        code: 'auth.not_authenticated',
        message: 'Not authenticated',
      } satisfies ApiError);
    }
    return { token, user };
  }
}