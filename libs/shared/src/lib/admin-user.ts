/** The roles a user can have. */
export const USER_ROLES = ['USER', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const isUserRole = (value: unknown): value is UserRole =>
  typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);

/** One row of the user table on the admin page. Dates are ISO strings, as in JSON. */
export interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
  /** When the email address was confirmed, or null if it is not confirmed yet. */
  emailVerifiedAt: string | null;
  /** Only for unconfirmed users: until when the newest code works. May lie in the past. */
  verificationCodeExpiresAt: string | null;
}