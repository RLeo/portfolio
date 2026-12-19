import { ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerLimitDetail } from '@nestjs/throttler';
import type { ApiError } from '@portfolio/shared';

const MINUTE_IN_MS = 60 * 1000;

// Per client address and per route. Attach a limit with @Throttle(...)
// and the guard with @UseGuards(AuthThrottlerGuard).
export const LOGIN_LIMIT = { default: { limit: 10, ttl: 15 * MINUTE_IN_MS } };
export const VERIFY_EMAIL_LIMIT = { default: { limit: 10, ttl: 15 * MINUTE_IN_MS } };
export const FORGOT_PASSWORD_LIMIT = { default: { limit: 5, ttl: 60 * MINUTE_IN_MS } };
export const RESET_PASSWORD_LIMIT = { default: { limit: 10, ttl: 15 * MINUTE_IN_MS } };
export const REGISTER_LIMIT = { default: { limit: 5, ttl: 60 * MINUTE_IN_MS } };

/** Counts requests per client address and answers with the same error format as the rest. */
@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    const { req } = this.getRequestResponse(context);
    // The address in this log shows whether the proxy setting (TRUST_PROXY) is right:
    // it has to be the address of the visitor, not of a proxy.
    this.logger.warn(`Too many requests from ${detail.tracker} to ${req.path}`);
    throw new HttpException(
      { code: 'auth.too_many_requests', message: 'Too many requests' } satisfies ApiError,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}