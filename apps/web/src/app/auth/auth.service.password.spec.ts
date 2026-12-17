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

    const login = service.login(user.email, 'old-password-123');
    http.expectOne('/api/auth/login').flush(user);
    await login;
  });

  afterEach(() => http.verify());

  it('sends both passwords', async () => {
    const change = service.changePassword('old-password-123', 'new-password-123');
    const request = http.expectOne('/api/auth/password');
    expect(request.request.body).toEqual({
      currentPassword: 'old-password-123',
      newPassword: 'new-password-123',
    });
    request.flush(null);
    await change;
  });

  it('forgets the user if the session has expired', async () => {
    const change = service.changePassword('old-password-123', 'new-password-123');
    http.expectOne('/api/auth/password').flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(change).rejects.toBeDefined();
    expect(service.user()).toBeNull();
  });
});