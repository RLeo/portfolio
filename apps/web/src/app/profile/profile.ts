import { Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import {
  FormField,
  form,
  maxLength,
  minLength,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { Router } from '@angular/router';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@portfolio/shared';
import { AuthService } from '../auth/auth.service';
import { errorMessage } from '../auth/error-message';

const EMPTY_FORM = { current: '', next: '', repeat: '' };

@Component({
  selector: 'app-profile',
  imports: [FormField],
  templateUrl: './profile.html',
  styleUrl: '../styles/form.scss',
})
export class Profile {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly minLength = PASSWORD_MIN_LENGTH;

  private readonly passwords = signal(EMPTY_FORM);
  protected readonly passwordForm = form(this.passwords, (path) => {
    required(path.current);
    required(path.next);
    minLength(path.next, PASSWORD_MIN_LENGTH);
    maxLength(path.next, PASSWORD_MAX_LENGTH);
    required(path.repeat);
    // own rule: both new passwords have to be equal
    validate(path.repeat, ({ value, valueOf }) =>
      value() === valueOf(path.next) ? undefined : { kind: 'mismatch' },
    );
  });

  protected readonly error = signal('');
  protected readonly saved = signal(false);

  constructor() {
    // Screen readers start reading at the new page's heading.
    afterNextRender(() => this.heading().nativeElement.focus());
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.passwordForm().submitting()) return;
    this.error.set('');
    this.saved.set(false);

    await submit(this.passwordForm, {
      action: async () => {
        const { current, next } = this.passwords();
        try {
          await this.auth.changePassword(current, next);
          this.passwordForm().reset(EMPTY_FORM);
          this.saved.set(true);
        } catch (error) {
          this.error.set(errorMessage(error));
          // no user any more: the session has expired
          if (!this.auth.user()) await this.router.navigateByUrl('/login');
        }
      },
      onInvalid: () => this.passwordForm().errorSummary()[0]?.fieldTree().focusBoundControl(),
    });
  }
}