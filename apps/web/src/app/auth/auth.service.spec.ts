import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

const user = { id: '1', email: 'ada@example.com', displayName: 'Ada', role: 'USER' } as const;

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify()); // fails on unexpected requests

  it('asks for the session only once', async () => {
    const first = service.restoreSession();
    http.expectOne('/api/auth/me').flush(user);

    expect(await first).toEqual(user);
    expect(await service.restoreSession()).toEqual(user);
  });

  it('asks again after a server error', async () => {
    const first = service.restoreSession();
    http.expectOne('/api/auth/me').flush(null, { status: 500, statusText: 'Server Error' });
    expect(await first).toBeNull();

    const second = service.restoreSession();
    http.expectOne('/api/auth/me').flush(user);
    expect(await second).toEqual(user);
  });

  it('sends the registration with the language of the emails and does not log in', async () => {
    const register = service.register(user.email, 'Ada', 'a-long-password', 'de');
    const request = http.expectOne('/api/auth/register');
    expect(request.request.body).toEqual({
      email: user.email,
      displayName: 'Ada',
      password: 'a-long-password',
      language: 'de',
    });
    request.flush(null, { status: 202, statusText: 'Accepted' });
    await register;

    expect(service.user()).toBeNull(); // the account is usable after the confirmation
  });

  it('asks for a reset code with the language of the email', async () => {
    const forgot = service.forgotPassword(user.email, 'de');
    const request = http.expectOne('/api/auth/forgot-password');
    expect(request.request.body).toEqual({ email: user.email, language: 'de' });
    request.flush(null, { status: 202, statusText: 'Accepted' });

    await expect(forgot).resolves.toBeUndefined();
  });

  it('sets a new password with the reset code and returns what the API says', async () => {
    const reset = service.resetPassword(user.email, 'ABCDEFGHJKLM', 'a-new-long-password', 'de');
    const request = http.expectOne('/api/auth/reset-password');
    expect(request.request.body).toEqual({
      email: user.email,
      code: 'ABCDEFGHJKLM',
      password: 'a-new-long-password',
      language: 'de',
    });
    request.flush({ emailVerified: false });

    await expect(reset).resolves.toEqual({ emailVerified: false });
  });

  it('sends email and code of the confirmation', async () => {
    const verify = service.verifyEmail(user.email, 'ABCDEFGHJKLM');
    const request = http.expectOne('/api/auth/verify-email');
    expect(request.request.body).toEqual({ email: user.email, code: 'ABCDEFGHJKLM' });
    request.flush(null, { status: 204, statusText: 'No Content' });

    await expect(verify).resolves.toBeUndefined();
  });

  it('keeps the user after login and forgets it after logout', async () => {
    const login = service.login(user.email, 'secret');
    const request = http.expectOne('/api/auth/login');
    expect(request.request.body).toEqual({ email: user.email, password: 'secret' });
    request.flush(user);
    await login;
    expect(service.user()).toEqual(user);

    const logout = service.logout();
    http.expectOne('/api/auth/logout').flush(null);
    await logout;
    expect(service.user()).toBeNull();
  });
  
  it('forgets the user without asking the API again', async () => {
    const first = service.restoreSession();
    http.expectOne('/api/auth/me').flush(user);
    await first;

    service.markLoggedOut();

    expect(service.user()).toBeNull();
    expect(await service.restoreSession()).toBeNull(); // no new request, see http.verify()
  });
});