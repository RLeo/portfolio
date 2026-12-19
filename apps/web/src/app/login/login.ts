import { Component, computed, inject, signal } from '@angular/core';
import { FormField, email, form, required, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { errorCode, errorMessage } from '../auth/error-message';

@Component({
  selector: 'app-login',
  imports: [FormField, RouterLink],
  templateUrl: './login.html',
  styleUrl: '../styles/form.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  // Signal Forms: the signal holds the data, the form adds validation and state.
  private readonly credentials = signal({ email: '', password: '' });
  protected readonly loginForm = form(this.credentials, (path) => {
    required(path.email);
    email(path.email);
    required(path.password);
  });

  /** The address typed so far, so that the page for a new password can start with it. */
  protected readonly forgotPasswordQuery = computed(() => {
    const email = this.credentials().email.trim();
    return email ? { email } : {};
  });

  protected readonly error = signal('');
  /** The password was right, but the code from the email was never entered. */
  protected readonly needsConfirmation = signal(false);

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault(); // no page reload
    if (this.loginForm().submitting()) return; // ignore double clicks
    this.error.set('');
    this.needsConfirmation.set(false);

    await submit(this.loginForm, {
      // only runs if all fields are valid
      action: async () => {
        const { email, password } = this.credentials();
        try {
          await this.auth.login(email, password);
          await this.router.navigateByUrl('/');
        } catch (error) {
          this.error.set(errorMessage(error));
          this.needsConfirmation.set(errorCode(error) === 'auth.email_not_verified');
        }
      },
      // move the focus to the first field with a problem
      onInvalid: () => this.loginForm().errorSummary()[0]?.fieldTree().focusBoundControl(),
    });
  }
}