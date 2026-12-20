import type { Request } from 'express';

export const COOKIE_NAME = 'session';

/** Returns the session token from the cookie header, or undefined if there is none. */
export const readToken = (request: Request) =>
  request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1);