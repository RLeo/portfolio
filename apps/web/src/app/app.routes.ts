import { Route } from '@angular/router';
import { authGuard, guestGuard } from './auth/auth.guards';
import { Home } from './home/home';
import { Login } from './login/login';

export const appRoutes: Route[] = [
  {
    path: '',
    component: Home,
    canActivate: [authGuard],
    title: $localize`:@@homeTitle:Home – Portfolio`,
  },
  {
    path: 'login',
    component: Login,
    canActivate: [guestGuard],
    title: $localize`:@@loginTitle:Sign in – Portfolio`,
  },
  { path: '**', redirectTo: '' },
];