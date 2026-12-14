export type ErrorCode =
  | 'auth.invalid_credentials'
  | 'auth.missing_fields'
  | 'auth.not_authenticated';

export interface ApiError {
  code: ErrorCode;
  message: string; // English, for developers and logs
}
