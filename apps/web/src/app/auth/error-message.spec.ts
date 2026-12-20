import { HttpErrorResponse } from '@angular/common/http';
import { errorCode, errorMessage } from './error-message';

describe('errorMessage', () => {
  it('translates a known error code', () => {
    const error = new HttpErrorResponse({ status: 401, error: { code: 'auth.invalid_credentials' } });
    expect(errorMessage(error)).toBe('Invalid email or password.');
  });

  it('asks to wait after too many requests', () => {
    const error = new HttpErrorResponse({ status: 429, error: { code: 'auth.too_many_requests' } });
    expect(errorMessage(error)).toContain('Too many attempts');
  });

  it.each([
    ['auth.email_not_verified', 'not confirmed yet'],
    ['auth.invalid_token', 'wrong, has expired or is locked'],
    ['auth.forbidden', 'need admin rights'],
    ['admin.cannot_modify_self', 'your own account'],
    ['admin.last_admin', 'last remaining admin'],
    ['admin.user_not_found', 'does not exist any more'],
  ])('translates %s', (code, text) => {
    expect(errorMessage(new HttpErrorResponse({ status: 400, error: { code } }))).toContain(text);
  });

  it('reads the error code of the API', () => {
    const error = new HttpErrorResponse({ status: 403, error: { code: 'auth.email_not_verified' } });

    expect(errorCode(error)).toBe('auth.email_not_verified');
    expect(errorCode(new HttpErrorResponse({ status: 500 }))).toBeUndefined();
    expect(errorCode(new Error('boom'))).toBeUndefined();
  });

  it('reports an unreachable server', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 0 }))).toContain('cannot be reached');
  });

  it('uses a general text for everything else', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 500 }))).toContain('Something went wrong');
    expect(errorMessage(new Error('boom'))).toContain('Something went wrong');
  });
});