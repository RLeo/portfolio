import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { CurrentUser, Language, PasswordResetResult } from '@portfolio/shared';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly currentUser = signal<CurrentUser | null>(null);
  private sessionChecked = false;

  readonly user = this.currentUser.asReadonly();

  /** Asks the API once whether the session cookie still belongs to a user. */
  async restoreSession(): Promise<CurrentUser | null> {
    if (!this.sessionChecked) {
      try {
        this.setUser(await firstValueFrom(this.http.get<CurrentUser>('/api/auth/me')));
      } catch (error) {
        // 401: "not logged in"
        this.sessionChecked = error instanceof HttpErrorResponse && error.status === 401;
      }
    }
    return this.currentUser();
  }

  /** The account can be used after the link in the confirmation email was opened. */
  async register(
    email: string,
    displayName: string,
    password: string,
    language: Language,
  ): Promise<void> {
    const body = { email, displayName, password, language };
    await firstValueFrom(this.http.post('/api/auth/register', body));
  }

  /** Asks for a code for a new password. The answer is the same whether or not there is an account. */
  async forgotPassword(email: string, language: Language): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/forgot-password', { email, language }));
  }

  /** Sets a new password with the code from the email. The account is logged out everywhere. */
  async resetPassword(
    email: string,
    code: string,
    password: string,
    language: Language,
  ): Promise<PasswordResetResult> {
    const body = { email, code, password, language };
    return firstValueFrom(this.http.post<PasswordResetResult>('/api/auth/reset-password', body));
  }

  /** Confirms the address with the code from the email. */
  async verifyEmail(email: string, code: string): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/verify-email', { email, code }));
  }

  async login(email: string, password: string): Promise<void> {
    const body = { email, password };
    this.setUser(await firstValueFrom(this.http.post<CurrentUser>('/api/auth/login', body)));
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/logout', null));
    this.setUser(null);
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    try {
      const body = { currentPassword, newPassword };
      await firstValueFrom(this.http.post('/api/auth/password', body));
    } catch (error) {
      // The session has expired in the meantime.
      if (error instanceof HttpErrorResponse && error.status === 401) this.setUser(null);
      throw error;
    }
  }

  /** Forgets the user, e.g. after the API answered 401 because the session has expired. */
  markLoggedOut(): void {
    this.setUser(null);
  }

  private setUser(user: CurrentUser | null): void {
    this.currentUser.set(user);
    this.sessionChecked = true;
  }
}