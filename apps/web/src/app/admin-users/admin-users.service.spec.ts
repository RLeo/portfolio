import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminUsersService } from './admin-users.service';

describe('AdminUsersService', () => {
  let service: AdminUsersService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdminUsersService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify()); // fails on unexpected requests

  it('loads all users', async () => {
    const result = service.list();
    http.expectOne({ method: 'GET', url: '/api/admin/users' }).flush([{ id: '1' }]);

    expect(await result).toEqual([{ id: '1' }]);
  });

  it('sends the new role', async () => {
    const result = service.changeRole('abc', 'ADMIN');
    const request = http.expectOne({ method: 'PATCH', url: '/api/admin/users/abc/role' });
    expect(request.request.body).toEqual({ role: 'ADMIN' });
    request.flush({ id: 'abc', role: 'ADMIN' });

    expect(await result).toEqual({ id: 'abc', role: 'ADMIN' });
  });

  it('deletes a user', async () => {
    const result = service.remove('abc');
    http.expectOne({ method: 'DELETE', url: '/api/admin/users/abc' }).flush(null);

    await expect(result).resolves.toBeUndefined();
  });
});