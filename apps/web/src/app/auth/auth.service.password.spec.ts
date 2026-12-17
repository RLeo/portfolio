import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

const user = { id: '1', email: 'ada@example.com', displayName: 'Ada', role: 'USER' } as const;

describe('AuthService.changePassword', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);

    const login = service.login(user.email, 'old-password');
    http.expectOne('/api/auth/login').flush(user);
    await login;
  });

  afterEach(() => http.verify());

  const change = () => service.changePassword('old-password', 'a-new-long-password');

  it('sends both passwords', async () => {
    const done = change();
    const request = http.expectOne('/api/auth/password');
    expect(request.request.body).toEqual({
      currentPassword: 'old-password',
      newPassword: 'a-new-long-password',
    });
    request.flush(null);
    await done;
  });

  it.each([
    [400, user], // wrong current password: still logged in
    [401, null], // session expired
  ])('after status %i the user is %o', async (status, expected) => {
    const done = change();
    http.expectOne('/api/auth/password').flush(null, { status, statusText: 'Error' });

    await expect(done).rejects.toBeTruthy();
    expect(service.user()).toEqual(expected);
  });
});