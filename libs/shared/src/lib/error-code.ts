export type ErrorCode =
  | 'auth.invalid_credentials'
  | 'auth.invalid_new_password'
  | 'auth.missing_fields'
  | 'auth.not_authenticated'
  | 'auth.wrong_password';

export interface ApiError {
  code: ErrorCode;
  message: string;
}
