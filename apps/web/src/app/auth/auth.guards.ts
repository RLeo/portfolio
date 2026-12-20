import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

// These guards only control navigation. The API has to protect the data itself.

/** Only for logged-in users. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (await auth.restoreSession()) ? true : router.createUrlTree(['/login']);
};

/** Only for visitors who are not logged in, e.g. the login page. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (await auth.restoreSession()) ? router.createUrlTree(['/']) : true;
};

/** Only for logged-in admins. Other users are sent to the start page. */
export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = await auth.restoreSession();
  if (!user) return router.createUrlTree(['/login']);
  return user.role === 'ADMIN' ? true : router.createUrlTree(['/']);
};