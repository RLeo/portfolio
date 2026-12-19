import { Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import {
  FormField,
  email,
  form,
  maxLength,
  minLength,
  pattern,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import {
  DISPLAY_NAME_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@portfolio/shared';
import { AuthService } from '../auth/auth.service';
import { errorMessage } from '../auth/error-message';
import { LanguageService } from '../core/language.service';

@Component({
  selector: 'app-register',
  imports: [FormField, RouterLink],
  templateUrl: './register.html',
  styleUrl: '../styles/form.scss',
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService).language;
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly minLength = PASSWORD_MIN_LENGTH;

  private readonly account = signal({ displayName: '', email: '', password: '', repeat: '' });
  protected readonly registerForm = form(this.account, (path) => {
    required(path.displayName);
    pattern(path.displayName, /\S/); // not only spaces
    maxLength(path.displayName, DISPLAY_NAME_MAX_LENGTH);
    required(path.email);
    email(path.email);
    maxLength(path.email, EMAIL_MAX_LENGTH);
    required(path.password);
    minLength(path.password, PASSWORD_MIN_LENGTH);
    maxLength(path.password, PASSWORD_MAX_LENGTH);
    required(path.repeat);
    validate(path.repeat, ({ value, valueOf }) =>
      value() === valueOf(path.password) ? undefined : { kind: 'mismatch' },
    );
  });

  protected readonly error = signal('');

  constructor() {
    // Screen readers start reading at the new page's heading.
    afterNextRender(() => this.heading().nativeElement.focus());
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault(); // no page reload
    if (this.registerForm().submitting()) return; // ignore double clicks
    this.error.set('');

    await submit(this.registerForm, {
      action: async () => {
        const { email, displayName, password } = this.account();
        try {
          await this.auth.register(email, displayName, password, this.language);
          // The email with the code is on its way, the next page asks for the code.
          await this.router.navigate(['/verify-email'], { queryParams: { email: email.trim() } });
        } catch (error) {
          this.error.set(errorMessage(error));
        }
      },
      onInvalid: () => this.registerForm().errorSummary()[0]?.fieldTree().focusBoundControl(),
    });
  }
}