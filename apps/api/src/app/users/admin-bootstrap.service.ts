import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    const email = process.env['ADMIN_EMAIL']?.trim().toLowerCase();
    const password = process.env['ADMIN_PASSWORD'];
    if (!email || !password) return;

    if ((await this.prisma.user.count()) > 0) return;

    if (password.length < 12) {
      this.logger.warn('ADMIN_PASSWORD is shorter than 12 characters. No admin has been created');
      return;
    }

    await this.prisma.user.create({
      data: {
        email,
        passwordHash: await hash(password), // The default is argon2id
        displayName: 'Admin',
        role: 'ADMIN',
        emailVerifiedAt: new Date(), // the first admin has no confirmation mail
      },
    });
    this.logger.log('Admin user created');
  }
}