/** How long the code in the password reset email works. */
export const PASSWORD_RESET_MINUTES = 60;

/** The answer of the API to a successful password reset. */
export interface PasswordResetResult {
  /**
   * False if the email address was never confirmed. The password is changed anyway,
   * a new confirmation code was sent and has to be entered before the first login.
   */
  emailVerified: boolean;
}