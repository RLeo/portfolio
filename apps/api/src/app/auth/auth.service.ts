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
  PASSWORD_RESET_MINUTES,
  PasswordResetResult,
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
// The two things a code can be used for, and how long it works.
type CodePurpose = 'EMAIL_VERIFICATION' | 'PASSWORD_RESET';
const CODE_MAX_AGE_MS: Record<CodePurpose, number> = {
  EMAIL_VERIFICATION: EMAIL_VERIFICATION_HOURS * 60 * 60 * 1000,
  PASSWORD_RESET: PASSWORD_RESET_MINUTES * 60 * 1000,
};

// Wrong codes allowed per code. The code is short, so guessing must be stopped early.
export const MAX_VERIFICATION_ATTEMPTS = 5;

// The user columns that may leave the API.
interface PublicUserSource {
  id: string;
  email: string;
  displayName: string;
  role: string;
}

// The owner of a code that was entered right.
interface CodeOwner {
  id: string;
  email: string;
  emailVerifiedAt: Date | null;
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

      const code = await this.issueCode(user.id, 'EMAIL_VERIFICATION');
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
    const owner = await this.findCodeOwner(email, code, 'EMAIL_VERIFICATION');

    // Both or nothing. The code is used up afterwards.
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: owner.id },
        data: { emailVerifiedAt: new Date() },
      }),
      this.prisma.oneTimeToken.deleteMany({
        where: { userId: owner.id, purpose: 'EMAIL_VERIFICATION' },
      }),
    ]);
  }

  /**
   * Sends a code for a new password. The caller always gets the same answer, so nobody
   * can find out which addresses are registered. It works for accounts that were never
   * confirmed too: the person may have lost the password right after registering.
   */
  async requestPasswordReset(email: string, language: Language): Promise<void> {
    const address = normalizeEmail(email);
    const user = await this.prisma.user.findUnique({ where: { email: address } });

    if (!user?.isActive) {
      // The other case hashes a code too. Do the same work here, so the time shows nothing.
      await hash(createVerificationCode());
      // A disabled account gets nothing. An unknown address hears that there is no account.
      if (!user) this.sendInBackground(this.mail.sendNoAccountMail(address, language));
      return;
    }

    const code = await this.issueCode(user.id, 'PASSWORD_RESET');
    this.sendInBackground(this.mail.sendPasswordResetMail(address, language, code));
  }

  /**
   * Sets a new password with the code from the email and logs the account out everywhere.
   * If the address was never confirmed, it stays unconfirmed and gets a new confirmation
   * code, to be entered before the first login.
   */
  async resetPassword(
    email: string,
    code: string,
    newPassword: string,
    language: Language,
  ): Promise<PasswordResetResult> {
    const owner = await this.findCodeOwner(email, code, 'PASSWORD_RESET');
    const passwordHash = await hash(newPassword);

    // All or nothing. Everyone who was logged in with the old password is logged out.
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: owner.id }, data: { passwordHash } }),
      this.prisma.oneTimeToken.deleteMany({
        where: { userId: owner.id, purpose: 'PASSWORD_RESET' },
      }),
      this.prisma.session.deleteMany({ where: { userId: owner.id } }),
    ]);

    if (!owner.emailVerifiedAt) {
      const verificationCode = await this.issueCode(owner.id, 'EMAIL_VERIFICATION');
      this.sendInBackground(
        this.mail.sendVerificationMail(owner.email, language, verificationCode),
      );
    }
    return { emailVerified: owner.emailVerifiedAt !== null };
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


  private async issueCode(userId: string, purpose: CodePurpose) {
    const code = createVerificationCode();
    const codeHash = await hash(code);
    // Both or nothing. An older code of the same kind for the same person stops working.
    await this.prisma.$transaction([
      this.prisma.oneTimeToken.deleteMany({ where: { userId, purpose } }),
      this.prisma.oneTimeToken.create({
        data: {
          tokenHash: codeHash,
          purpose,
          userId,
          expiresAt: new Date(Date.now() + CODE_MAX_AGE_MS[purpose]),
        },
      }),
    ]);
    return code;
  }

  /**
   * The owner of the code, or an error. A wrong, expired or used up code and an unknown
   * address all give the same answer.
   */
  private async findCodeOwner(
    email: string,
    code: string,
    purpose: CodePurpose,
  ): Promise<CodeOwner> {
    const normalized = normalizeVerificationCode(code);
    // A typo in the length or characters does not use up an attempt.
    const owner = isVerificationCode(normalized)
      ? await this.checkCode(email, normalized, purpose)
      : null;
    if (!owner) {
      throw new BadRequestException({
        code: 'auth.invalid_token',
        message: 'The code is wrong or has expired',
      } satisfies ApiError);
    }
    return owner;
  }

  private async checkCode(
    email: string,
    code: string,
    purpose: CodePurpose,
  ): Promise<CodeOwner | null> {
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
    const stored = user
      ? await this.prisma.oneTimeToken.findFirst({ where: { userId: user.id, purpose } })
      : null;

    if (!user?.isActive || !stored || stored.expiresAt < new Date()) {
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

    return (await verify(stored.tokenHash, code)) ? user : null;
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