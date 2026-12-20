import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './auth.guards';
import { AuthService } from './auth.service';

describe('auth guards', () => {
  type TestUser = { id: string; role: 'USER' | 'ADMIN' } | null;

  async function run(guard: CanActivateFn, user: TestUser) {
    const restoreSession = async () => user;
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { restoreSession } }],
    });

    const result = await TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    // true, or the URL of the redirect
    return result === true ? true : TestBed.inject(Router).serializeUrl(result as never);
  }

  const normalUser: TestUser = { id: '1', role: 'USER' };
  const admin: TestUser = { id: '2', role: 'ADMIN' };

  it('authGuard lets users pass', async () => {
    expect(await run(authGuard, normalUser)).toBe(true);
  });

  it('authGuard sends visitors to the login page', async () => {
    expect(await run(authGuard, null)).toBe('/login');
  });

  it('guestGuard lets visitors pass', async () => {
    expect(await run(guestGuard, null)).toBe(true);
  });

  it('guestGuard sends users to the start page', async () => {
    expect(await run(guestGuard, normalUser)).toBe('/');
  });

  it('adminGuard lets admins pass', async () => {
    expect(await run(adminGuard, admin)).toBe(true);
  });

  it('adminGuard sends normal users to the start page', async () => {
    expect(await run(adminGuard, normalUser)).toBe('/');
  });

  it('adminGuard sends visitors to the login page', async () => {
    expect(await run(adminGuard, null)).toBe('/login');
  });
});