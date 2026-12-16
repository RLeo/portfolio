import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
import { authGuard, guestGuard } from './auth.guards';
import { AuthService } from './auth.service';

describe('auth guards', () => {
  async function run(guard: CanActivateFn, loggedIn: boolean) {
    const restoreSession = async () => (loggedIn ? { id: '1' } : null);
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { restoreSession } }],
    });

    const result = await TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    // true, or the URL of the redirect
    return result === true ? true : TestBed.inject(Router).serializeUrl(result as never);
  }

  it('authGuard lets users pass', async () => {
    expect(await run(authGuard, true)).toBe(true);
  });

  it('authGuard sends visitors to the login page', async () => {
    expect(await run(authGuard, false)).toBe('/login');
  });

  it('guestGuard lets visitors pass', async () => {
    expect(await run(guestGuard, false)).toBe(true);
  });

  it('guestGuard sends users to the start page', async () => {
    expect(await run(guestGuard, true)).toBe('/');
  });
});