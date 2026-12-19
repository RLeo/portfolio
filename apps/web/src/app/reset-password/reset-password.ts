import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormField,
  email,
  form,
  maxLength,
  minLength,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RESET_MINUTES,
  PasswordResetResult,
  VERIFICATION_CODE_LENGTH,
  isVerificationCode,
  normalizeVerificationCode,
} from '@portfolio/shared';
import { AuthService } from '../auth/auth.service';
import { errorCode, errorMessage } from '../auth/error-message';
import { LanguageService } from '../core/language.service';

/**
 * Where the code from the password reset email is entered, together with the new password.
 * The page before and the link in the email only fill in the fields. Nothing is sent before
 * the person presses the button.
 */
@Component({
  selector: 'app-reset-password',
  imports: [FormField, RouterLink],
  templateUrl: './reset-password.html',
  styleUrl: '../styles/form.scss',
})
export class ResetPassword {
  private readonly auth = inject(AuthService);
  private readonly language = inject(LanguageService).language;
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly doneHeading = viewChild<ElementRef<HTMLElement>>('doneHeading');

  protected readonly minutes = PASSWORD_RESET_MINUTES;
  protected readonly codeLength = VERIFICATION_CODE_LENGTH;
  protected readonly minLength = PASSWORD_MIN_LENGTH;

  private readonly entries = signal(this.initialValues());
  protected readonly resetForm = form(this.entries, (path) => {
    required(path.email);
    email(path.email);
    required(path.code);
    validate(path.code, ({ value }) =>
      isVerificationCode(normalizeVerificationCode(value())) ? undefined : { kind: 'format' },
    );
    required(path.password);
    minLength(path.password, PASSWORD_MIN_LENGTH);
    maxLength(path.password, PASSWORD_MAX_LENGTH);
    required(path.repeat);
    validate(path.repeat, ({ value, valueOf }) =>
      value() === valueOf(path.password) ? undefined : { kind: 'mismatch' },
    );
  });

  /** The address typed so far, so that the page for a new code can start with it. */
  protected readonly newCodeQuery = computed(() => {
    const email = this.entries().email.trim();
    return email ? { email } : {};
  });

  protected readonly error = signal('');
  /** Set when the password is changed. Tells whether the address still has to be confirmed. */
  protected readonly result = signal<PasswordResetResult | null>(null);
  /** The address the password was changed for, for the link to the confirmation page. */
  protected readonly changedFor = signal('');

  constructor() {
    // Screen readers start reading at the new page's heading.
    afterNextRender(() => this.heading().nativeElement.focus());
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault(); // no page reload
    if (this.resetForm().submitting()) return; // ignore double clicks
    this.error.set('');

    await submit(this.resetForm, {
      action: async () => {
        const { email, code, password } = this.entries();
        try {
          const result = await this.auth.resetPassword(
            email.trim(),
            normalizeVerificationCode(code),
            password,
            this.language,
          );
          this.changedFor.set(email.trim());
          this.result.set(result);
          // The form is gone now, so the focus moves to the message that replaced it.
          afterNextRender(() => this.doneHeading()?.nativeElement.focus(), {
            injector: this.injector,
          });
        } catch (error) {
          // The general text tells to register again, here a new code is what helps.
          this.error.set(
            errorCode(error) === 'auth.invalid_token'
              ? $localize`:@@errorInvalidResetCode:The code is wrong, has expired or is locked after too many wrong tries. Request a new code.`
              : errorMessage(error),
          );
        }
      },
      onInvalid: () => this.resetForm().errorSummary()[0]?.fieldTree().focusBoundControl(),
    });
  }

  private initialValues() {
    const query = inject(ActivatedRoute).snapshot.queryParamMap;
    return {
      email: query.get('email') ?? '',
      code: query.get('code') ?? '',
      password: '',
      repeat: '',
    };
  }
}