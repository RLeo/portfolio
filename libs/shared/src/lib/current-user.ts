/** The logged-in user, as returned by /api/auth/login and /api/auth/me. */
export interface CurrentUser {
  id: string;
  email: string;
  displayName: string;
  role: 'USER' | 'ADMIN';
}