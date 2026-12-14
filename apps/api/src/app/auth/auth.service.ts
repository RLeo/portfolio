import { Injectable, UnauthorizedException } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import type { ApiError } from '@portfolio/shared';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

export const SESSION_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  // Verified if the email is unknown, so that the response takes equally long.
  // This prevents attackers from finding out which emails are registered.
  private readonly dummyHash = hash('dummy-password');

  constructor(private readonly prisma: PrismaService) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    const valid = await verify(user?.passwordHash ?? (await this.dummyHash), password);
    if (!user || !valid || !user.isActive) {
      throw new UnauthorizedException({
        code: 'auth.invalid_credentials',
        message: 'Invalid email or password',
      } satisfies ApiError);
    }

    // clean up expired sessions of this user
    await this.prisma.session.deleteMany({
      where: { userId: user.id, expiresAt: { lt: new Date() } },
    });

    const token = randomBytes(32).toString('base64url');
    await this.prisma.session.create({
      data: {
        tokenHash: hashToken(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + SESSION_MAX_AGE_MS),
      },
    });
    return { token, user: this.toPublicUser(user) };
  }

  async findUser(token: string) {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt < new Date() || !session.user.isActive) {
      return null;
    }
    return this.toPublicUser(session.user);
  }

  async logout(token: string) {
    // deleteMany does not throw if the session no longer exists
    await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  // never expose passwordHash
  private toPublicUser(user: { id: string; email: string; displayName: string; role: string }) {
    const { id, email, displayName, role } = user;
    return { id, email, displayName, role };
  }
}