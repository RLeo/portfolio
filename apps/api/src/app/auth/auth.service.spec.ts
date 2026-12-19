import { 
  BadRequestException, 
  ForbiddenException, 
  Logger, 
  UnauthorizedException 
} from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService, SESSION_MAX_AGE_MS } from './auth.service';
import { MailService } from '../mail/mail.service';
import { isVerificationCode } from '@portfolio/shared';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

describe('AuthService', () => {
  const prisma = {
    user: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    session: { create: jest.fn(), deleteMany: jest.fn(), findUnique: jest.fn() },
    oneTimeToken: {
      create: jest.fn(),
      deleteMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const mail = {
    sendVerificationMail: jest.fn(),
    sendAlreadyRegisteredMail: jest.fn(),
    sendPasswordResetMail: jest.fn(),
    sendNoAccountMail: jest.fn(),
  };
  let service: AuthService;
  let passwordHash: string;

  const user = (overrides = {}) => ({
    id: '1',
    email: 'admin@example.com',
    displayName: 'Admin',
    role: 'ADMIN',
    isActive: true,
    emailVerifiedAt: new Date(),
    passwordHash,
    ...overrides,
  });
  const publicUser = { id: '1', email: 'admin@example.com', displayName: 'Admin', role: 'ADMIN' };

  beforeAll(async () => {
    passwordHash = await hash('a-long-password');
  });

  beforeEach(() => {
    jest.resetAllMocks();
    mail.sendVerificationMail.mockResolvedValue(undefined);
    mail.sendAlreadyRegisteredMail.mockResolvedValue(undefined);
    mail.sendPasswordResetMail.mockResolvedValue(undefined);
    mail.sendNoAccountMail.mockResolvedValue(undefined);
    prisma.$transaction.mockResolvedValue([]);
    service = new AuthService(prisma as unknown as PrismaService, mail as unknown as MailService);
  });

  describe('register', () => {
    const register = () => service.register('Ada@Example.com', 'Ada', 'a-long-password', 'de');
    const newUser = user({ id: '2', emailVerifiedAt: null });

    it('stores an unconfirmed account with a normalized email and a password hash', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(newUser);

      await register();

      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'ada@example.com' } });
      const { data } = prisma.user.create.mock.calls[0][0];
      expect(data).toEqual({
        email: 'ada@example.com',
        displayName: 'Ada',
        passwordHash: expect.stringMatching(/^\$argon2id\$/),
      });
      expect(prisma.session.create).not.toHaveBeenCalled(); // no login before the confirmation
    });

    it('stores only the hash of the code, with an expiry date, and mails the code', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(newUser);
      const before = Date.now();

      await register();

      const [, , code] = mail.sendVerificationMail.mock.calls[0];
      expect(isVerificationCode(code)).toBe(true);
      expect(mail.sendVerificationMail).toHaveBeenCalledWith('ada@example.com', 'de', code);
      const { data } = prisma.oneTimeToken.create.mock.calls[0][0];
      expect(data).toMatchObject({ purpose: 'EMAIL_VERIFICATION', userId: '2' });
      expect(data.tokenHash).not.toContain(code);
      expect(await verify(data.tokenHash, code)).toBe(true);
      const day = 24 * 60 * 60 * 1000;
      expect(data.expiresAt.getTime()).toBeGreaterThanOrEqual(before + day);
      expect(data.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + day);
      expect(prisma.oneTimeToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: '2', purpose: 'EMAIL_VERIFICATION' },
      });
    });

    it('tells the owner of a confirmed address by mail and creates nothing', async () => {
      prisma.user.findUnique.mockResolvedValue(user());

      await expect(register()).resolves.toBeUndefined();

      expect(mail.sendAlreadyRegisteredMail).toHaveBeenCalledWith('ada@example.com', 'de');
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(mail.sendVerificationMail).not.toHaveBeenCalled();
    });

    it('overwrites a registration that was never confirmed and sends a new link', async () => {
      prisma.user.findUnique.mockResolvedValue(user({ id: '2', emailVerifiedAt: null }));
      prisma.user.update.mockResolvedValue(newUser);

      await register();

      const { where, data } = prisma.user.update.mock.calls[0][0];
      expect(where).toEqual({ id: '2' });
      expect(data).toEqual({
        displayName: 'Ada',
        passwordHash: expect.stringMatching(/^\$argon2id\$/),
      });
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(mail.sendVerificationMail).toHaveBeenCalled();
    });

    it('stays quiet when another request registered the same address at the same moment', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockRejectedValue({ code: 'P2002' });

      await expect(register()).resolves.toBeUndefined();

      expect(mail.sendVerificationMail).not.toHaveBeenCalled();
    });

    it('passes on other database errors', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockRejectedValue(new Error('connection lost'));

      await expect(register()).rejects.toThrow('connection lost');
    });

    it('does not fail when the mail cannot be sent, and logs it without the token', async () => {
      const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(newUser);
      mail.sendVerificationMail.mockRejectedValue(new Error('connection refused'));

      await expect(register()).resolves.toBeUndefined();
      await new Promise(process.nextTick); // the mail is sent in the background

      expect(logged).toHaveBeenCalledWith('Could not send an email: connection refused');
    });
  });

  describe('verifyEmail', () => {
    const CODE = 'ABCDEFGHJKLM';
    let stored: Record<string, unknown>;

    beforeEach(async () => {
      stored = {
        id: 't1',
        userId: '2',
        purpose: 'EMAIL_VERIFICATION',
        tokenHash: await hash(CODE),
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 0,
      };
      prisma.user.findUnique.mockResolvedValue(user({ id: '2', emailVerifiedAt: null }));
      prisma.oneTimeToken.findFirst.mockResolvedValue(stored);
      prisma.oneTimeToken.update.mockResolvedValue({ attempts: 1 });
    });

    const expectRejected = async (result: Promise<void>) => {
      await expect(result).rejects.toThrow(BadRequestException);
      await expect(result).rejects.toMatchObject({ response: { code: 'auth.invalid_token' } });
      expect(prisma.user.update).not.toHaveBeenCalled();
    };

    it('confirms the address and uses up the code, also if it is typed in groups', async () => {
      await service.verifyEmail(' Ada@Example.com ', 'abcd-efgh-jklm');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'ada@example.com' } });
      expect(prisma.oneTimeToken.findFirst).toHaveBeenCalledWith({
        where: { userId: '2', purpose: 'EMAIL_VERIFICATION' },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: '2' },
        data: { emailVerifiedAt: expect.any(Date) },
      });
      expect(prisma.oneTimeToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: '2', purpose: 'EMAIL_VERIFICATION' },
      });
    });

    it('counts every guess, a wrong one is rejected', async () => {
      await expectRejected(service.verifyEmail('ada@example.com', 'ZZZZZZZZZZZZ'));

      expect(prisma.oneTimeToken.update).toHaveBeenCalledWith({
        where: { id: 't1' },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      });
    });

    it('rejects the code of a disabled account', async () => {
      prisma.user.findUnique.mockResolvedValue(user({ id: '2', isActive: false }));
      await expectRejected(service.verifyEmail('ada@example.com', CODE));
      expect(prisma.oneTimeToken.update).not.toHaveBeenCalled();
    });

    it('rejects every code once the limit of guesses is used up, even the right one', async () => {
      prisma.oneTimeToken.update.mockResolvedValue({ attempts: 6 });

      await expectRejected(service.verifyEmail('ada@example.com', CODE));
    });

    it('allows the last of the five guesses', async () => {
      prisma.oneTimeToken.update.mockResolvedValue({ attempts: 5 });

      await expect(service.verifyEmail('ada@example.com', CODE)).resolves.toBeUndefined();
    });

    it('rejects an expired code without counting', async () => {
      stored['expiresAt'] = new Date(Date.now() - 1000);

      await expectRejected(service.verifyEmail('ada@example.com', CODE));
      expect(prisma.oneTimeToken.update).not.toHaveBeenCalled();
    });

    it('rejects an unknown address and an address without code in the same way', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expectRejected(service.verifyEmail('nobody@example.com', CODE));

      prisma.user.findUnique.mockResolvedValue(user());
      prisma.oneTimeToken.findFirst.mockResolvedValue(null);
      await expectRejected(service.verifyEmail('ada@example.com', CODE));
    });

    it.each(['', 'ABC', 'ABCDEFGHJ0', 'ABCDEFGHJKLMN'])(
      'rejects the malformed code "%s" without looking anything up',
      async (code) => {
        await expectRejected(service.verifyEmail('ada@example.com', code));

        expect(prisma.user.findUnique).not.toHaveBeenCalled();
        expect(prisma.oneTimeToken.update).not.toHaveBeenCalled();
      },
    );
  });

  describe('requestPasswordReset', () => {
    const request = () => service.requestPasswordReset(' Ada@Example.com ', 'de');

    it.each([
      ['a confirmed account', new Date()],
      ['an account that was never confirmed', null],
    ])('sends a reset code for %s', async (_name, emailVerifiedAt) => {
      prisma.user.findUnique.mockResolvedValue(user({ id: '2', emailVerifiedAt }));
      const before = Date.now();

      await request();

      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'ada@example.com' } });
      const [, , code] = mail.sendPasswordResetMail.mock.calls[0];
      expect(isVerificationCode(code)).toBe(true);
      expect(mail.sendPasswordResetMail).toHaveBeenCalledWith('ada@example.com', 'de', code);
      const { data } = prisma.oneTimeToken.create.mock.calls[0][0];
      expect(data).toMatchObject({ purpose: 'PASSWORD_RESET', userId: '2' });
      expect(await verify(data.tokenHash, code)).toBe(true); // only the hash is stored
      const hour = 60 * 60 * 1000;
      expect(data.expiresAt.getTime()).toBeGreaterThanOrEqual(before + hour);
      expect(data.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + hour);
      expect(prisma.oneTimeToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: '2', purpose: 'PASSWORD_RESET' }, // an older reset code stops working
      });
    });

    it('tells an unknown address that there is no account, and creates nothing', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(request()).resolves.toBeUndefined();

      expect(mail.sendNoAccountMail).toHaveBeenCalledWith('ada@example.com', 'de');
      expect(prisma.oneTimeToken.create).not.toHaveBeenCalled();
      expect(mail.sendPasswordResetMail).not.toHaveBeenCalled();
    });

    it('sends nothing at all for a disabled account', async () => {
      prisma.user.findUnique.mockResolvedValue(user({ isActive: false }));

      await expect(request()).resolves.toBeUndefined();

      expect(prisma.oneTimeToken.create).not.toHaveBeenCalled();
      expect(mail.sendPasswordResetMail).not.toHaveBeenCalled();
      expect(mail.sendNoAccountMail).not.toHaveBeenCalled();
    });

    it('does not fail when the mail cannot be sent', async () => {
      const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      prisma.user.findUnique.mockResolvedValue(user());
      mail.sendPasswordResetMail.mockRejectedValue(new Error('connection refused'));

      await expect(request()).resolves.toBeUndefined();
      await new Promise(process.nextTick); // the mail is sent in the background

      expect(logged).toHaveBeenCalledWith('Could not send an email: connection refused');
    });
  });

  describe('resetPassword', () => {
    const CODE = 'ABCDEFGHJKLM';
    let stored: Record<string, unknown>;
    const reset = (password = 'a-new-long-password') =>
      service.resetPassword('ada@example.com', 'abcd-efgh-jklm', password, 'de');

    beforeEach(async () => {
      stored = {
        id: 't1',
        userId: '2',
        purpose: 'PASSWORD_RESET',
        tokenHash: await hash(CODE),
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 0,
      };
      prisma.user.findUnique.mockResolvedValue(user({ id: '2' }));
      prisma.oneTimeToken.findFirst.mockResolvedValue(stored);
      prisma.oneTimeToken.update.mockResolvedValue({ attempts: 1 });
    });

    it('looks for a reset code, not for a confirmation code', async () => {
      await reset();

      expect(prisma.oneTimeToken.findFirst).toHaveBeenCalledWith({
        where: { userId: '2', purpose: 'PASSWORD_RESET' },
      });
    });

    it('sets the new password, uses up the code and logs the account out everywhere', async () => {
      await expect(reset()).resolves.toEqual({ emailVerified: true });

      const { where, data } = prisma.user.update.mock.calls[0][0];
      expect(where).toEqual({ id: '2' });
      expect(await verify(data.passwordHash, 'a-new-long-password')).toBe(true);
      expect(data).not.toHaveProperty('emailVerifiedAt');
      expect(prisma.oneTimeToken.deleteMany).toHaveBeenCalledWith({
        where: { userId: '2', purpose: 'PASSWORD_RESET' },
      });
      expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: '2' } });
      expect(mail.sendVerificationMail).not.toHaveBeenCalled();
    });

    it('keeps an unconfirmed account unconfirmed and sends a new confirmation code', async () => {
      prisma.user.findUnique.mockResolvedValue(user({ id: '2', emailVerifiedAt: null }));

      await expect(reset()).resolves.toEqual({ emailVerified: false });

      expect(prisma.user.update.mock.calls[0][0].data).not.toHaveProperty('emailVerifiedAt');
      const [, , verificationCode] = mail.sendVerificationMail.mock.calls[0];
      expect(mail.sendVerificationMail).toHaveBeenCalledWith(
        'admin@example.com', // the address stored for the account
        'de',
        verificationCode,
      );
      const { data } = prisma.oneTimeToken.create.mock.calls[0][0];
      expect(data).toMatchObject({ purpose: 'EMAIL_VERIFICATION', userId: '2' });
      expect(await verify(data.tokenHash, verificationCode)).toBe(true);
    });

    it('changes nothing and counts the guess when the code is wrong', async () => {
      const result = service.resetPassword(
        'ada@example.com',
        'ZZZZ-ZZZZ-ZZZZ',
        'a-new-long-password',
        'de',
      );

      await expect(result).rejects.toThrow(BadRequestException);
      await expect(result).rejects.toMatchObject({ response: { code: 'auth.invalid_token' } });
      expect(prisma.oneTimeToken.update).toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.session.deleteMany).not.toHaveBeenCalled();
    });

    it('rejects every code once the limit of guesses is used up, even the right one', async () => {
      prisma.oneTimeToken.update.mockResolvedValue({ attempts: 6 });

      await expect(reset()).rejects.toThrow(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('rejects an expired code, an unknown address and a malformed code the same way', async () => {
      stored['expiresAt'] = new Date(Date.now() - 1000);
      await expect(reset()).rejects.toMatchObject({ response: { code: 'auth.invalid_token' } });

      prisma.user.findUnique.mockResolvedValue(null);
      await expect(reset()).rejects.toMatchObject({ response: { code: 'auth.invalid_token' } });

      await expect(
        service.resetPassword('ada@example.com', 'ABC', 'a-new-long-password', 'de'),
      ).rejects.toMatchObject({ response: { code: 'auth.invalid_token' } });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('does not accept a confirmation code for a reset', async () => {
      prisma.oneTimeToken.findFirst.mockResolvedValue(null); // only a confirmation code exists

      await expect(reset()).rejects.toThrow(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('normalizes the email and returns the user without the password hash', async () => {
      prisma.user.findUnique.mockResolvedValue(user());

      const result = await service.login(' Admin@Example.com ', 'a-long-password');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'admin@example.com' } });
      expect(result.user).toEqual(publicUser);
    });

    it('stores only the hash of the token with an expiry date', async () => {
      prisma.user.findUnique.mockResolvedValue(user());
      const before = Date.now();

      const { token } = await service.login('admin@example.com', 'a-long-password');

      const { data } = prisma.session.create.mock.calls[0][0];
      expect(data.userId).toBe('1');
      expect(data.tokenHash).toBe(sha256(token));
      expect(data.expiresAt.getTime()).toBeGreaterThanOrEqual(before + SESSION_MAX_AGE_MS);
      expect(data.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + SESSION_MAX_AGE_MS);
    });

    it('removes expired sessions of the user', async () => {
      prisma.user.findUnique.mockResolvedValue(user());

      await service.login('admin@example.com', 'a-long-password');

      expect(prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { userId: '1', expiresAt: { lt: expect.any(Date) } },
      });
    });

    it('does not log in an unconfirmed account, but only says so for the right password', async () => {
      prisma.user.findUnique.mockResolvedValue(user({ emailVerifiedAt: null }));

      const result = service.login('admin@example.com', 'a-long-password');

      await expect(result).rejects.toThrow(ForbiddenException);
      await expect(result).rejects.toMatchObject({ response: { code: 'auth.email_not_verified' } });
      expect(prisma.session.create).not.toHaveBeenCalled();
      await expect(service.login('admin@example.com', 'wrong')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it.each([
      ['wrong password', {}, 'wrong'],
      ['unknown user', null, 'a-long-password'],
      ['inactive user', { isActive: false }, 'a-long-password'],
    ])('rejects: %s', async (_name, overrides, password) => {
      prisma.user.findUnique.mockResolvedValue(overrides && user(overrides));

      const result = service.login('admin@example.com', password);

      await expect(result).rejects.toThrow(UnauthorizedException);
      await expect(result).rejects.toMatchObject({
        response: { code: 'auth.invalid_credentials' },
      });
      expect(prisma.session.create).not.toHaveBeenCalled();
    });
  });

  describe('findUser', () => {
    const session = (expiresInMs: number, overrides = {}) => ({
      expiresAt: new Date(Date.now() + expiresInMs),
      user: user(overrides),
    });

    it('looks up the session by token hash and returns the public user', async () => {
      prisma.session.findUnique.mockResolvedValue(session(60_000));

      await expect(service.findUser('token')).resolves.toEqual(publicUser);
      expect(prisma.session.findUnique).toHaveBeenCalledWith({
        where: { tokenHash: sha256('token') },
        include: { user: true },
      });
    });

    it.each([
      ['unknown session', () => null],
      ['expired session', () => session(-1000)],
      ['inactive user', () => session(60_000, { isActive: false })],
    ])('returns null: %s', async (_name, found) => {
      prisma.session.findUnique.mockResolvedValue(found());

      await expect(service.findUser('token')).resolves.toBeNull();
    });
  });

  describe('logout', () => {
    it('deletes the session with the hashed token', async () => {
      await service.logout('token');

      expect(prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { tokenHash: sha256('token') },
      });
    });
  });
});
