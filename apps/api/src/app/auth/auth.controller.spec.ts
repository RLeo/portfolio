import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthController } from './auth.controller';
import { AuthService, SESSION_MAX_AGE_MS } from './auth.service';

describe('AuthController', () => {
  const auth = { 
    register: jest.fn(), 
    login: jest.fn(), 
    findUser: jest.fn(), 
    logout: jest.fn(), 
    verifyEmail: jest.fn(), 
    requestPasswordReset: jest.fn(),
    resetPassword: jest.fn()
  };
  const response = { cookie: jest.fn(), clearCookie: jest.fn() };
  const controller = new AuthController(auth as unknown as AuthService);
  const res = response as unknown as Response;
  const request = (cookie?: string) => ({ headers: { cookie } }) as unknown as Request;
  const user = { id: '1', email: 'admin@example.com', displayName: 'Admin', role: 'ADMIN' };
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: false, path: '/' };

  beforeEach(() => jest.resetAllMocks());

  describe('verifyEmail', () => {
    it('passes on email and code', async () => {
      await controller.verifyEmail({ email: 'ada@example.com', code: 'ABCD-EFGH-JKLM' });

      expect(auth.verifyEmail).toHaveBeenCalledWith('ada@example.com', 'ABCD-EFGH-JKLM');
    });

    it.each([
      undefined,
      {},
      { email: 'ada@example.com' },
      { code: 'ABCDEFGHJKLM' },
      { email: 42, code: 'ABCDEFGHJKLM' },
    ])('rejects the body %j', async (body) => {
      await expect(controller.verifyEmail(body)).rejects.toMatchObject({
        response: { code: 'auth.missing_fields' },
      });
      expect(auth.verifyEmail).not.toHaveBeenCalled();
    });
  });

    describe('register', () => {
    const input = { email: ' ada@example.com ', displayName: ' Ada ', password: 'a-long-password' };

    it('passes on cleaned-up data and sets no cookie', async () => {
      await expect(controller.register({ ...input, language: 'de' })).resolves.toBeUndefined();

      expect(auth.register).toHaveBeenCalledWith('ada@example.com', 'Ada', 'a-long-password', 'de');
      expect(response.cookie).not.toHaveBeenCalled();
    });

    it.each([undefined, 'fr', 42])(
      'writes the emails in English for the language %j',
      async (language) => {
        await controller.register({ ...input, language });

        expect(auth.register).toHaveBeenCalledWith(
          'ada@example.com',
          'Ada',
          'a-long-password',
          'en',
        );
      },
    );

    it.each([
      ['auth.missing_fields', { displayName: undefined }],
      ['auth.invalid_email', { email: 'ada' }],
      ['auth.invalid_email', { email: `${'a'.repeat(250)}@b.de` }],
      ['auth.invalid_display_name', { displayName: '   ' }],
      ['auth.invalid_display_name', { displayName: 'a'.repeat(51) }],
      ['auth.invalid_new_password', { password: 'short' }],
      ['auth.invalid_new_password', { password: 'a'.repeat(129) }],
    ])('rejects with %s: %o', async (code, change) => {
      await expect(controller.register({ ...input, ...change })).rejects.toMatchObject({
        response: { code },
      });
      expect(auth.register).not.toHaveBeenCalled();
    });
  });

  describe('forgotPassword', () => {
    it('passes on the cleaned-up address and the language', async () => {
      await expect(
        controller.forgotPassword({ email: ' ada@example.com ', language: 'de' }),
      ).resolves.toBeUndefined();

      expect(auth.requestPasswordReset).toHaveBeenCalledWith('ada@example.com', 'de');
    });

    it.each([undefined, 'fr', 42])(
      'writes the email in English for the language %j',
      async (language) => {
        await controller.forgotPassword({ email: 'ada@example.com', language });

        expect(auth.requestPasswordReset).toHaveBeenCalledWith('ada@example.com', 'en');
      },
    );

    it.each([
      ['auth.missing_fields', undefined],
      ['auth.missing_fields', {}],
      ['auth.invalid_email', { email: 'ada' }],
      ['auth.invalid_email', { email: `${'a'.repeat(250)}@b.de` }],
    ])('rejects with %s: %o', async (code, body) => {
      await expect(controller.forgotPassword(body)).rejects.toMatchObject({ response: { code } });
      expect(auth.requestPasswordReset).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    const input = { email: 'ada@example.com', code: 'ABCDE-FGHJK', password: 'a-long-password' };

    it('passes on everything and returns the result', async () => {
      auth.resetPassword.mockResolvedValue({ emailVerified: false });

      await expect(controller.resetPassword({ ...input, language: 'de' })).resolves.toEqual({
        emailVerified: false,
      });
      expect(auth.resetPassword).toHaveBeenCalledWith(
        'ada@example.com',
        'ABCDE-FGHJK',
        'a-long-password',
        'de',
      );
    });

    it('writes the confirmation email in English for an unknown language', async () => {
      await controller.resetPassword({ ...input, language: 'fr' });

      expect(auth.resetPassword).toHaveBeenCalledWith(
        'ada@example.com',
        'ABCDE-FGHJK',
        'a-long-password',
        'en',
      );
    });

    it.each([
      ['auth.missing_fields', undefined],
      ['auth.missing_fields', { ...input, code: undefined }],
      ['auth.missing_fields', { ...input, email: 42 }],
      ['auth.invalid_new_password', { ...input, password: 'short' }],
      ['auth.invalid_new_password', { ...input, password: 'a'.repeat(129) }],
    ])('rejects with %s: %o, before any code is checked', async (code, body) => {
      await expect(controller.resetPassword(body)).rejects.toMatchObject({ response: { code } });
      expect(auth.resetPassword).not.toHaveBeenCalled();
    });
  });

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
