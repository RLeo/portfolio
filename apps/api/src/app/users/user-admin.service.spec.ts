import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ErrorCode } from '@portfolio/shared';
import { PrismaService } from '../prisma/prisma.service';
import { UserAdminService } from './user-admin.service';

describe('UserAdminService', () => {
  const prisma = {
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
  };
  const ADMIN_ID = 'admin-1';
  const USER_ID = 'user-1';
  let service: UserAdminService;

  const row = (overrides = {}) => ({
    id: USER_ID,
    email: 'ada@example.com',
    displayName: 'Ada',
    role: 'USER',
    createdAt: new Date('2026-01-01T10:00:00.000Z'),
    emailVerifiedAt: new Date('2026-01-02T10:00:00.000Z'),
    oneTimeTokens: [],
    ...overrides,
  });

  // Checks the HTTP status and the error code that the frontend translates.
  const expectRejection = async (promise: Promise<unknown>, status: HttpStatus, code: ErrorCode) => {
    const error = await promise.then(
      () => undefined,
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(status);
    expect((error as HttpException).getResponse()).toMatchObject({ code });
  };

  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    service = new UserAdminService(prisma as unknown as PrismaService);
  });

  describe('list', () => {
    it('shows the confirmation date of a confirmed user and no code expiry', async () => {
      prisma.user.findMany.mockResolvedValue([
        row({ oneTimeTokens: [{ expiresAt: new Date('2026-02-01T00:00:00.000Z') }] }),
      ]);

      const [user] = await service.list();

      expect(user.emailVerifiedAt).toBe('2026-01-02T10:00:00.000Z');
      expect(user.verificationCodeExpiresAt).toBeNull();
    });

    it('shows the expiry of the newest code for an unconfirmed user', async () => {
      prisma.user.findMany.mockResolvedValue([
        row({
          emailVerifiedAt: null,
          oneTimeTokens: [{ expiresAt: new Date('2026-02-01T00:00:00.000Z') }],
        }),
      ]);

      const [user] = await service.list();

      expect(user.emailVerifiedAt).toBeNull();
      expect(user.verificationCodeExpiresAt).toBe('2026-02-01T00:00:00.000Z');
    });

    it('has no expiry for an unconfirmed user without a code', async () => {
      prisma.user.findMany.mockResolvedValue([row({ emailVerifiedAt: null })]);

      const [user] = await service.list();

      expect(user.verificationCodeExpiresAt).toBeNull();
    });

    it('never asks the database for the password hash', async () => {
      prisma.user.findMany.mockResolvedValue([]);

      await service.list();

      expect(prisma.user.findMany.mock.calls[0][0].select).not.toHaveProperty('passwordHash');
    });
  });

  describe('changeRole', () => {
    it('promotes a user to admin', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'USER' });
      prisma.user.update.mockResolvedValue(row({ role: 'ADMIN' }));

      const result = await service.changeRole(ADMIN_ID, USER_ID, 'ADMIN');

      expect(result.role).toBe('ADMIN');
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: USER_ID }, data: { role: 'ADMIN' } }),
      );
      expect(prisma.user.count).not.toHaveBeenCalled();
    });

    it('demotes an admin if another admin exists', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.user.count.mockResolvedValue(1);
      prisma.user.update.mockResolvedValue(row({ role: 'USER' }));

      const result = await service.changeRole(ADMIN_ID, USER_ID, 'USER');

      expect(result.role).toBe('USER');
      expect(prisma.user.count).toHaveBeenCalledWith({
        where: { role: 'ADMIN', id: { not: USER_ID } },
      });
    });

    it('refuses to change the own role', async () => {
      await expectRejection(
        service.changeRole(ADMIN_ID, ADMIN_ID, 'USER'),
        HttpStatus.FORBIDDEN,
        'admin.cannot_modify_self',
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('answers 404 for an unknown user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expectRejection(
        service.changeRole(ADMIN_ID, USER_ID, 'ADMIN'),
        HttpStatus.NOT_FOUND,
        'admin.user_not_found',
      );
    });

    it('refuses to demote the last admin', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.user.count.mockResolvedValue(0);

      await expectRejection(
        service.changeRole(ADMIN_ID, USER_ID, 'USER'),
        HttpStatus.FORBIDDEN,
        'admin.last_admin',
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('deletes a user', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'USER' });
      prisma.user.delete.mockResolvedValue(undefined);

      await service.delete(ADMIN_ID, USER_ID);

      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: USER_ID } });
      expect(prisma.user.count).not.toHaveBeenCalled();
    });

    it('deletes an admin if another admin exists', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.user.count.mockResolvedValue(1);

      await service.delete(ADMIN_ID, USER_ID);

      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: USER_ID } });
    });

    it('refuses to delete the own account', async () => {
      await expectRejection(
        service.delete(ADMIN_ID, ADMIN_ID),
        HttpStatus.FORBIDDEN,
        'admin.cannot_modify_self',
      );
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('answers 404 for an unknown user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expectRejection(
        service.delete(ADMIN_ID, USER_ID),
        HttpStatus.NOT_FOUND,
        'admin.user_not_found',
      );
    });

    it('refuses to delete the last admin', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.user.count.mockResolvedValue(0);

      await expectRejection(
        service.delete(ADMIN_ID, USER_ID),
        HttpStatus.FORBIDDEN,
        'admin.last_admin',
      );
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });
  });
});