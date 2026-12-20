import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AdminUser, ApiError, ErrorCode, UserRole } from '@portfolio/shared';
import { PrismaService } from '../prisma/prisma.service';

// What the admin table needs from the database. The password hash is never selected.
const adminUserSelect = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  createdAt: true,
  emailVerifiedAt: true,
  // Only the newest confirmation code matters for the table.
  oneTimeTokens: {
    where: { purpose: 'EMAIL_VERIFICATION' },
    orderBy: { expiresAt: 'desc' },
    take: 1,
    select: { expiresAt: true },
  },
} as const;

interface AdminUserRow {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: Date;
  emailVerifiedAt: Date | null;
  oneTimeTokens: { expiresAt: Date }[];
}

const toAdminUser = (row: AdminUserRow): AdminUser => {
  // A confirmed user has no open code that matters, so only unconfirmed users show an expiry.
  const code = row.emailVerifiedAt ? undefined : row.oneTimeTokens[0];
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
    emailVerifiedAt: row.emailVerifiedAt?.toISOString() ?? null,
    verificationCodeExpiresAt: code?.expiresAt.toISOString() ?? null,
  };
};

const apiError = (code: ErrorCode, message: string) => ({ code, message }) satisfies ApiError;

export const userNotFound = () =>
  new NotFoundException(apiError('admin.user_not_found', 'User not found'));

@Injectable()
export class UserAdminService {
  private readonly logger = new Logger(UserAdminService.name);

  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<AdminUser[]> {
    const rows = await this.prisma.user.findMany({
      select: adminUserSelect,
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toAdminUser);
  }

  async changeRole(adminId: string, userId: string, role: UserRole): Promise<AdminUser> {
    this.rejectSelf(adminId, userId);
    const user = await this.findUserOrThrow(userId);
    if (user.role === 'ADMIN' && role === 'USER') {
      await this.requireOtherAdmin(userId);
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { role },
      select: adminUserSelect,
    });
    this.logger.log(`Admin ${adminId} set the role of user ${userId} to ${role}`);
    return toAdminUser(updated);
  }

  async delete(adminId: string, userId: string): Promise<void> {
    this.rejectSelf(adminId, userId);
    const user = await this.findUserOrThrow(userId);
    if (user.role === 'ADMIN') {
      await this.requireOtherAdmin(userId);
    }

    // The sessions and codes of the user are deleted by the database (onDelete: Cascade).
    await this.prisma.user.delete({ where: { id: userId } });
    this.logger.log(`Admin ${adminId} deleted user ${userId}`);
  }

  // Admins must not lock themselves out by accident, so the own account is off limits.
  private rejectSelf(adminId: string, userId: string) {
    if (adminId === userId) {
      throw new ForbiddenException(
        apiError('admin.cannot_modify_self', 'Admins cannot change or delete their own account'),
      );
    }
  }

  private async findUserOrThrow(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    if (!user) throw userNotFound();
    return user;
  }

  // Safety net: the system must never end up without an admin.
  private async requireOtherAdmin(userId: string) {
    const others = await this.prisma.user.count({
      where: { role: 'ADMIN', id: { not: userId } },
    });
    if (others === 0) {
      throw new ForbiddenException(
        apiError('admin.last_admin', 'The last remaining admin cannot be removed or demoted'),
      );
    }
  }
}