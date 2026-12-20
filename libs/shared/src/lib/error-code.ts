export type ErrorCode =
  | 'admin.cannot_modify_self'
  | 'admin.invalid_role'
  | 'admin.last_admin'
  | 'admin.user_not_found'
  | 'auth.email_not_verified'
  | 'auth.forbidden'
  | 'auth.invalid_credentials'
  | 'auth.invalid_display_name'
  | 'auth.invalid_email'
  | 'auth.invalid_new_password'
  | 'auth.invalid_token'
  | 'auth.missing_fields'
  | 'auth.not_authenticated'
  | 'auth.too_many_requests'
  | 'auth.wrong_password';

export interface ApiError {
  code: ErrorCode;
  message: string;
}
