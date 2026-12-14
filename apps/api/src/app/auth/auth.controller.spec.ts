import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthController } from './auth.controller';
import { AuthService, SESSION_MAX_AGE_MS } from './auth.service';

describe('AuthController', () => {
  const auth = { login: jest.fn(), findUser: jest.fn(), logout: jest.fn() };
  const response = { cookie: jest.fn(), clearCookie: jest.fn() };
  const controller = new AuthController(auth as unknown as AuthService);
  const res = response as unknown as Response;
  const request = (cookie?: string) => ({ headers: { cookie } }) as unknown as Request;
  const user = { id: '1', email: 'admin@example.com', displayName: 'Admin', role: 'ADMIN' };
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: false, path: '/' };

  beforeEach(() => jest.resetAllMocks());

  describe('login', () => {
    it('sets the session cookie and returns the user without the token', async () => {
      auth.login.mockResolvedValue({ token: 'abc', user });

      const result = await controller.login({ email: 'a@b.de', password: 'secret' }, res);

      expect(result).toEqual(user);
      expect(auth.login).toHaveBeenCalledWith('a@b.de', 'secret');
      expect(response.cookie).toHaveBeenCalledWith('session', 'abc', {
        ...cookieOptions,
        maxAge: SESSION_MAX_AGE_MS,
      });
    });

    it.each([
      ['no body', undefined],
      ['missing password', { email: 'a@b.de' }],
      ['email is not a string', { email: 1, password: 'secret' }],
    ])('rejects: %s', async (_name, body) => {
      const result = controller.login(body, res);

      await expect(result).rejects.toThrow(BadRequestException);
      await expect(result).rejects.toMatchObject({ response: { code: 'auth.missing_fields' } });
      expect(auth.login).not.toHaveBeenCalled();
    });

    it('sets no cookie if the login fails', async () => {
      auth.login.mockRejectedValue(new UnauthorizedException());

      await expect(controller.login({ email: 'a@b.de', password: 'x' }, res)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(response.cookie).not.toHaveBeenCalled();
    });
  });

  describe('me', () => {
    it('reads the session cookie among other cookies', async () => {
      auth.findUser.mockResolvedValue(user);

      await expect(controller.me(request('theme=dark; session=abc'))).resolves.toEqual(user);
      expect(auth.findUser).toHaveBeenCalledWith('abc');
    });

    it('rejects a request without session cookie', async () => {
      await expect(controller.me(request())).rejects.toMatchObject({
        response: { code: 'auth.not_authenticated' },
      });
      expect(auth.findUser).not.toHaveBeenCalled();
    });

    it('rejects an invalid session', async () => {
      auth.findUser.mockResolvedValue(null);

      await expect(controller.me(request('session=old'))).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('deletes the session and clears the cookie', async () => {
      await controller.logout(request('session=abc'), res);

      expect(auth.logout).toHaveBeenCalledWith('abc');
      expect(response.clearCookie).toHaveBeenCalledWith('session', cookieOptions);
    });

    it('clears the cookie even without a session', async () => {
      await controller.logout(request(), res);

      expect(auth.logout).not.toHaveBeenCalled();
      expect(response.clearCookie).toHaveBeenCalled();
    });
  });
});
