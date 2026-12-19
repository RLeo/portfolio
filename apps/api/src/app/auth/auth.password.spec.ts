import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import type { Request } from 'express';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MailService } from '../mail/mail.service';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

describe('change password', () => {
  describe('AuthService', () => {
    const prisma = {
      user: { findUniqueOrThrow: jest.fn(), update: jest.fn() },
      session: { deleteMany: jest.fn() },
      $transaction: jest.fn(),
    };
    
    const service = new AuthService(prisma as unknown as PrismaService, {} as MailService);
    
    beforeEach(async () => {
      jest.resetAllMocks();
      prisma.user.findUniqueOrThrow.mockResolvedValue({
        passwordHash: await hash('old-password-123'),
      });
    });

    it('stores the new hash and closes all other sessions', async () => {
      await service.changePassword('1', 'token', 'old-password-123', 'new-password-123');

      const { data } = prisma.user.update.mock.calls[0][0];
      await expect(verify(data.passwordHash, 'new-password-123')).resolves.toBe(true);
      expect(prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { userId: '1', tokenHash: { not: sha256('token') } },
      });
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('rejects a wrong current password', async () => {
      const result = service.changePassword('1', 'token', 'wrong', 'new-password-123');

      await expect(result).rejects.toMatchObject({ response: { code: 'auth.wrong_password' } });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('AuthController', () => {
    const auth = { findUser: jest.fn(), changePassword: jest.fn() };
    const controller = new AuthController(auth as unknown as AuthService);
    const request = { headers: { cookie: 'session=abc' } } as unknown as Request;
    const body = { currentPassword: 'old-password-123', newPassword: 'new-password-123' };

    beforeEach(() => {
      jest.resetAllMocks();
      auth.findUser.mockResolvedValue({ id: '1' });
    });

    it('changes the password of the logged-in user', async () => {
      await controller.changePassword(body, request);

      expect(auth.changePassword).toHaveBeenCalledWith(
        '1',
        'abc',
        body.currentPassword,
        body.newPassword,
      );
    });

    it('requires a valid session', async () => {
      auth.findUser.mockResolvedValue(null);

      await expect(controller.changePassword(body, request)).rejects.toThrow(UnauthorizedException);
      expect(auth.changePassword).not.toHaveBeenCalled();
    });

    it.each([
      ['no body', undefined],
      ['new password too short', { ...body, newPassword: 'short' }],
      ['new password too long', { ...body, newPassword: 'x'.repeat(129) }],
    ])('rejects: %s', async (_name, invalid) => {
      await expect(controller.changePassword(invalid, request)).rejects.toThrow(
        BadRequestException,
      );
      expect(auth.changePassword).not.toHaveBeenCalled();
    });
  });
});