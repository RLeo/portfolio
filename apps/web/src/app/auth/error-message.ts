import { HttpErrorResponse } from '@angular/common/http';
import type { ApiError, ErrorCode } from '@portfolio/shared';

/** Translated text for a failed request. The English API message is not shown. */
export function errorMessage(error: unknown): string {
  // The compiler complains here if a new ErrorCode has no text yet.
  const texts: Record<ErrorCode, string> = {
    'auth.invalid_credentials': $localize`:@@errorInvalidCredentials:Invalid email or password.`,
    'auth.invalid_new_password': $localize`:@@errorInvalidNewPassword:The new password is too short or too long.`,
    'auth.missing_fields': $localize`:@@errorMissingFields:Please fill in all fields.`,
    'auth.not_authenticated': $localize`:@@errorNotAuthenticated:Please sign in again.`,
    'auth.wrong_password': $localize`:@@errorWrongPassword:The current password is wrong.`,
  };
  const fallback = $localize`:@@errorUnknown:Something went wrong. Please try again later.`;

  if (!(error instanceof HttpErrorResponse)) return fallback;

  // status 0: the request never reached the server
  if (error.status === 0) {
    return $localize`:@@errorOffline:The server cannot be reached. Please check your connection.`;
  }

  const code = (error.error as Partial<ApiError> | null)?.code;
  return (code && texts[code]) || fallback;
}