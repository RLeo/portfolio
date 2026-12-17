import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import type { ApiError } from '@portfolio/shared';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

export const SESSION_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// The user columns that may leave the API.
interface PublicUserSource {
  id: string;
  email: string;
  displayName: string;
  role: string;
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

@Injectable()
export class AuthService {
  // Verified if the email is unknown, so that the response takes equally long.
  // This prevents attackers from finding out which emails are registered.
  private readonly dummyHash = hash('dummy-password');

  constructor(private readonly prisma: PrismaService) {}

  async register(email: string, displayName: string, password: string) {
    const passwordHash = await hash(password);
    try {
      // No role given: the database default is USER.
      const user = await this.prisma.user.create({
        data: { email: normalizeEmail(email), displayName, passwordHash },
      });
      return await this.startSession(user);
    } catch (error) {
      // P2002: unique constraint, here the email. Checking first would not be
      // safe, as two requests could run at the same time.
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException({
          code: 'auth.email_taken',
          message: 'An account with this email already exists',
        } satisfies ApiError);
      }
      throw error;
    }
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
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

    return this.startSession(user);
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

  async changePassword(
    userId: string,
    token: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verify(user.passwordHash, currentPassword))) {
      // 400 and not 401: the session is still valid.
      throw new BadRequestException({
        code: 'auth.wrong_password',
        message: 'Current password is wrong',
      } satisfies ApiError);
    }

    const passwordHash = await hash(newPassword);
    // Both or nothing. Other sessions are closed, the current one stays.
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.session.deleteMany({
        where: { userId, tokenHash: { not: hashToken(token) } },
      }),
    ]);
  }

  private async startSession(user: PublicUserSource) {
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

  // never expose passwordHash
  private toPublicUser(user: PublicUserSource) {
    const { id, email, displayName, role } = user;
    return { id, email, displayName, role };
  }
}