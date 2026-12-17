import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService, SESSION_MAX_AGE_MS } from './auth.service';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

describe('AuthService', () => {
  const prisma = {
    user: { findUnique: jest.fn(), create: jest.fn() },
    session: { create: jest.fn(), deleteMany: jest.fn(), findUnique: jest.fn() },
  };
  let service: AuthService;
  let passwordHash: string;

  const user = (overrides = {}) => ({
    id: '1',
    email: 'admin@example.com',
    displayName: 'Admin',
    role: 'ADMIN',
    isActive: true,
    passwordHash,
    ...overrides,
  });
  const publicUser = { id: '1', email: 'admin@example.com', displayName: 'Admin', role: 'ADMIN' };

  beforeAll(async () => {
    passwordHash = await hash('a-long-password');
  });

  beforeEach(() => {
    jest.resetAllMocks();
    service = new AuthService(prisma as unknown as PrismaService);
  });

  describe('register', () => {
    const register = () => service.register('Ada@Example.com', 'Ada', 'a-long-password');

    it('stores a normalized email and a password hash, then starts a session', async () => {
      prisma.user.create.mockResolvedValue(user({ role: 'USER' }));

      const result = await register();

      const { data } = prisma.user.create.mock.calls[0][0];
      expect(data).toEqual({
        email: 'ada@example.com',
        displayName: 'Ada',
        passwordHash: expect.stringMatching(/^\$argon2id\$/),
      });
      expect(prisma.session.create).toHaveBeenCalled();
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('rejects an email that is already registered', async () => {
      prisma.user.create.mockRejectedValue({ code: 'P2002' });

      const result = register();

      await expect(result).rejects.toThrow(ConflictException);
      await expect(result).rejects.toMatchObject({ response: { code: 'auth.email_taken' } });
      expect(prisma.session.create).not.toHaveBeenCalled();
    });

    it('passes on other database errors', async () => {
      prisma.user.create.mockRejectedValue(new Error('connection lost'));

      await expect(register()).rejects.toThrow('connection lost');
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
