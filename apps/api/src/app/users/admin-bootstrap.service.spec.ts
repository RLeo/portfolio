import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { verify } from '@node-rs/argon2';
import { PrismaService } from '../prisma/prisma.service';
import { AdminBootstrapService } from './admin-bootstrap.service';

describe('AdminBootstrapService', () => {
  const originalEnv = process.env;
  const prisma = { user: { count: jest.fn(), create: jest.fn() } };
  let service: AdminBootstrapService;

  beforeEach(async () => {
    jest.resetAllMocks();
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();

    process.env = {
      ...originalEnv,
      ADMIN_EMAIL: '  Admin@Example.com',
      ADMIN_PASSWORD: 'a-long-password',
    };
    prisma.user.count.mockResolvedValue(0);

    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminBootstrapService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = moduleRef.get(AdminBootstrapService);
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('creates an admin with normalized email and hashed password', async () => {
    await service.onApplicationBootstrap();

    expect(prisma.user.create).toHaveBeenCalledTimes(1);
    const { data } = prisma.user.create.mock.calls[0][0];
    expect(data).toMatchObject({
      email: 'admin@example.com',
      displayName: 'Admin',
      role: 'ADMIN',
      emailVerifiedAt: expect.any(Date),
    });
    await expect(verify(data.passwordHash, 'a-long-password')).resolves.toBe(true);
  });

  it.each(['ADMIN_EMAIL', 'ADMIN_PASSWORD'])('does nothing if %s is missing', async (name) => {
    delete process.env[name];

    await service.onApplicationBootstrap();

    expect(prisma.user.count).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('does not create an admin if a user already exists', async () => {
    prisma.user.count.mockResolvedValue(1);

    await service.onApplicationBootstrap();

    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('rejects a password shorter than 12 characters', async () => {
    process.env['ADMIN_PASSWORD'] = 'x'.repeat(11);

    await service.onApplicationBootstrap();

    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).toHaveBeenCalled();
  });
});