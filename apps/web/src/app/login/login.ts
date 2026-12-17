import { Component, inject, signal } from '@angular/core';
import { FormField, email, form, required, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { errorMessage } from '../auth/error-message';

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

  protected readonly error = signal('');

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault(); // no page reload
    if (this.loginForm().submitting()) return; // ignore double clicks
    this.error.set('');

    await submit(this.loginForm, {
      // only runs if all fields are valid
      action: async () => {
        const { email, password } = this.credentials();
        try {
          await this.auth.login(email, password);
          await this.router.navigateByUrl('/');
        } catch (error) {
          this.error.set(errorMessage(error));
        }
      },
      // move the focus to the first field with a problem
      onInvalid: () => this.loginForm().errorSummary()[0]?.fieldTree().focusBoundControl(),
    });
  }
}