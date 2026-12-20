import { HttpErrorResponse } from '@angular/common/http';
import type { ApiError, ErrorCode } from '@portfolio/shared';


/** The error code of the API in a failed request, if there is one. */
export function errorCode(error: unknown): ErrorCode | undefined {
  if (!(error instanceof HttpErrorResponse)) return undefined;
  return (error.error as Partial<ApiError> | null)?.code;
}

/** Translated text for a failed request. The English API message is not shown. */
export function errorMessage(error: unknown): string {
  // The compiler complains here if a new ErrorCode has no text yet.
  const texts: Record<ErrorCode, string> = {
    'admin.cannot_modify_self': $localize`:@@errorCannotModifySelf:You cannot change or delete your own account.`,
    'admin.invalid_role': $localize`:@@errorInvalidRole:The role is not valid.`,
    'admin.last_admin': $localize`:@@errorLastAdmin:The last remaining admin cannot be removed or demoted.`,
    'admin.user_not_found': $localize`:@@errorUserNotFound:This user does not exist any more.`,
    'auth.forbidden': $localize`:@@errorForbidden:You need admin rights for this.`,
    'auth.email_not_verified': $localize`:@@errorEmailNotVerified:Your email address is not confirmed yet. Enter the code from the email we sent you, or register again to get a new one.`,
    'auth.invalid_display_name': $localize`:@@errorInvalidDisplayName:The name is empty or too long.`,
    'auth.invalid_email': $localize`:@@errorInvalidEmail:The email address is not valid.`,
    'auth.invalid_credentials': $localize`:@@errorInvalidCredentials:Invalid email or password.`,
    'auth.invalid_new_password': $localize`:@@errorInvalidNewPassword:The password is too short or too long.`,
    'auth.invalid_token': $localize`:@@errorInvalidToken:The code is wrong, has expired or is locked after too many wrong tries. Register again to get a new one.`,
    'auth.missing_fields': $localize`:@@errorMissingFields:Please fill in all fields.`,
    'auth.not_authenticated': $localize`:@@errorNotAuthenticated:Please sign in again.`,
    'auth.too_many_requests': $localize`:@@errorTooManyRequests:Too many attempts. Please wait a while and try again.`,
    'auth.wrong_password': $localize`:@@errorWrongPassword:The current password is wrong.`,
  };
  const fallback = $localize`:@@errorUnknown:Something went wrong. Please try again later.`;

  if (!(error instanceof HttpErrorResponse)) return fallback;

  // status 0: the request never reached the server
  if (error.status === 0) {
    return $localize`:@@errorOffline:The server cannot be reached. Please check your connection.`;
  }

  const code = errorCode(error);
  return (code && texts[code]) || fallback;
}