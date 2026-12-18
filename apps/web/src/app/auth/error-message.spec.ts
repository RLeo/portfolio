import { HttpErrorResponse } from '@angular/common/http';
import { errorMessage } from './error-message';

describe('errorMessage', () => {
  it('translates a known error code', () => {
    const error = new HttpErrorResponse({ status: 401, error: { code: 'auth.invalid_credentials' } });
    expect(errorMessage(error)).toBe('Invalid email or password.');
  });

  it('asks to wait after too many requests', () => {
    const error = new HttpErrorResponse({ status: 429, error: { code: 'auth.too_many_requests' } });
    expect(errorMessage(error)).toContain('Too many attempts');
  });

  it('reports an unreachable server', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 0 }))).toContain('cannot be reached');
  });

  it('uses a general text for everything else', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 500 }))).toContain('Something went wrong');
    expect(errorMessage(new Error('boom'))).toContain('Something went wrong');
  });
});