import { Route } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './auth/auth.guards';
import { AdminUsers } from './admin-users/admin-users';
import { Home } from './home/home';
import { Login } from './login/login';
import { Register } from './register/register';
import { Profile } from './profile/profile';
import { VerifyEmail } from './verify-email/verify-email';
import { ForgotPassword } from './forgot-password/forgot-password';
import { ResetPassword } from './reset-password/reset-password';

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
  {
    path: 'register',
    component: Register,
    canActivate: [guestGuard],
    title: $localize`:@@registerTitle:Register – Portfolio`,
  },
  {
    path: 'forgot-password',
    component: ForgotPassword,
    canActivate: [guestGuard],
    title: $localize`:@@forgotPasswordTitle:Forgot password – Portfolio`,
  },
  {
    path: 'reset-password',
    component: ResetPassword,
    canActivate: [guestGuard],
    title: $localize`:@@resetPasswordTitle:Reset password – Portfolio`,
  },
  {
    path: 'verify-email',
    component: VerifyEmail,
    title: $localize`:@@verifyEmailTitle:Confirm email address – Portfolio`,
  },
  {
    path: 'profile',
    component: Profile,
    canActivate: [authGuard],
    title: $localize`:@@profileTitle:Profile – Portfolio`,
  },
  {
    path: 'admin/users',
    component: AdminUsers,
    canActivate: [adminGuard],
    title: $localize`:@@adminUsersTitle:Users – Portfolio`,
  },
  { path: '**', redirectTo: '' },
];