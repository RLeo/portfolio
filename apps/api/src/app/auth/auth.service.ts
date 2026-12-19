import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import {
  ApiError,
  EMAIL_VERIFICATION_HOURS,
  Language,
  isVerificationCode,
  normalizeVerificationCode,
} from '@portfolio/shared';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { 
  createToken, 
  createVerificationCode, 
  hashToken 
} from './token';

export const SESSION_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const EMAIL_VERIFICATION_MAX_AGE_MS = EMAIL_VERIFICATION_HOURS * 60 * 60 * 1000;
// Wrong codes allowed per code. The code is short, so guessing must be stopped early.
export const MAX_VERIFICATION_ATTEMPTS = 5;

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
  private readonly logger = new Logger(AuthService.name);

  // Verified if the email is unknown, so that the response takes equally long.
  // This prevents attackers from finding out which emails are registered.
  private readonly dummyHash = hash('dummy-password');

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  /**
   * Creates an account that cannot be used before the email address is confirmed.
   * The caller always gets the same answer, so nobody can find out which addresses
   * are registered. The email tells the owner of the address what happened.
   */
  async register(
    email: string,
    displayName: string,
    password: string,
    language: Language,
  ): Promise<void> {
    const address = normalizeEmail(email);
    // Always hash, so that all cases take about the same time.
    const passwordHash = await hash(password);

    const existing = await this.prisma.user.findUnique({
      where: { email: address },
    });
    if (existing?.emailVerifiedAt) {
      // The other case hashes a code too. Do the same work here, so the time shows nothing.
      await hash(createVerificationCode());
      this.sendInBackground(this.mail.sendAlreadyRegisteredMail(address, language));
      return;
    }

    try {
      // A registration that was never confirmed is overwritten. Otherwise someone could
      // register a stranger's address with a password they know and wait until the
      // stranger confirms it.
      const user = existing
        ? await this.prisma.user.update({
            where: { id: existing.id },
            data: { displayName, passwordHash },
          })
        : await this.prisma.user.create({
            data: { email: address, displayName, passwordHash },
          });

      const code = await this.createVerificationCode(user.id);
      this.sendInBackground(this.mail.sendVerificationMail(address, language, code));
    } catch (error) {
      // P2002: unique constraint. Another request registered the same address at the
      // same moment and sends the mail. Any other error is a real problem.
      if ((error as { code?: string }).code !== 'P2002') throw error;
    }
  }

  /**
   * Confirms the address with the code from the email. A wrong, expired or used up code
   * and an unknown address all give the same answer.
   */
  async verifyEmail(email: string, code: string): Promise<void> {
    const normalized = normalizeVerificationCode(code);
    // A typo in the length or characters does not use up an attempt.
    const userId = isVerificationCode(normalized) ? await this.checkCode(email, normalized) : null;
    if (!userId) {
      throw new BadRequestException({
        code: 'auth.invalid_token',
        message: 'The code is wrong or has expired',
      } satisfies ApiError);
    }

    // Both or nothing. The code is used up afterwards.
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { emailVerifiedAt: new Date() },
      }),
      this.prisma.oneTimeToken.deleteMany({
        where: { userId, purpose: 'EMAIL_VERIFICATION' },
      }),
    ]);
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
    // Only said after the password was right, so it shows nothing to strangers.
    if (!user.emailVerifiedAt) {
      throw new ForbiddenException({
        code: 'auth.email_not_verified',
        message: 'The email address is not confirmed yet',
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
    await this.prisma.session.deleteMany({
      where: { tokenHash: hashToken(token) },
    });
  }

  async changePassword(
    userId: string,
    token: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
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
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      this.prisma.session.deleteMany({
        where: { userId, tokenHash: { not: hashToken(token) } },
      }),
    ]);
  }

  private async createVerificationCode(userId: string) {
    const code = createVerificationCode();
    const codeHash = await hash(code);
    // Both or nothing. An older code of the same person stops working.
    await this.prisma.$transaction([
      this.prisma.oneTimeToken.deleteMany({
        where: { userId, purpose: 'EMAIL_VERIFICATION' },
      }),
      this.prisma.oneTimeToken.create({
        data: {
          tokenHash: codeHash,
          purpose: 'EMAIL_VERIFICATION',
          userId,
          expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_MAX_AGE_MS),
        },
      }),
    ]);
    return code;
  }

  /** The id of the user if the code is right, otherwise null. */
  private async checkCode(email: string, code: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
    const stored = user
      ? await this.prisma.oneTimeToken.findFirst({
          where: { userId: user.id, purpose: 'EMAIL_VERIFICATION' },
        })
      : null;

    if (!user || !stored || stored.expiresAt < new Date()) {
      // Hash anyway, so that unknown addresses take as long as known ones.
      await verify(await this.dummyHash, code);
      return null;
    }

    // Count first, so that guesses sent at the same moment cannot get past the limit.
    const { attempts } = await this.prisma.oneTimeToken.update({
      where: { id: stored.id },
      data: { attempts: { increment: 1 } },
      select: { attempts: true },
    });
    if (attempts > MAX_VERIFICATION_ATTEMPTS) return null;

    return (await verify(stored.tokenHash, code)) ? user.id : null;
  }

  // The answer must not wait for the mail server: it would show whether the address
  // is new, and a broken mail server must not break the registration.
  private sendInBackground(sending: Promise<void>) {
    sending.catch((error: unknown) =>
      this.logger.error(
        `Could not send an email: ${error instanceof Error ? error.message : error}`,
      ),
    );
  }

  private async startSession(user: PublicUserSource) {
    const token = createToken();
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