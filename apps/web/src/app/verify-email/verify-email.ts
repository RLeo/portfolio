import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormField, email, form, required, submit, validate } from '@angular/forms/signals';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  EMAIL_VERIFICATION_HOURS,
  VERIFICATION_CODE_LENGTH,
  isVerificationCode,
  normalizeVerificationCode,
} from '@portfolio/shared';
import { AuthService } from '../auth/auth.service';
import { errorMessage } from '../auth/error-message';

/**
 * Where the code from the confirmation email is entered. The registration and the link in
 * the email only fill in the fields. Nothing is sent before the person presses the button.
 */
@Component({
  selector: 'app-verify-email',
  imports: [FormField, RouterLink],
  templateUrl: './verify-email.html',
  styleUrl: '../styles/form.scss',
})
export class VerifyEmail {
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly doneHeading = viewChild<ElementRef<HTMLElement>>('doneHeading');

  protected readonly hours = EMAIL_VERIFICATION_HOURS;
  protected readonly codeLength = VERIFICATION_CODE_LENGTH;

  private readonly confirmation = signal(this.initialValues());
  protected readonly confirmForm = form(this.confirmation, (path) => {
    required(path.email);
    email(path.email);
    required(path.code);
    validate(path.code, ({ value }) =>
      isVerificationCode(normalizeVerificationCode(value())) ? undefined : { kind: 'format' },
    );
  });

  protected readonly error = signal('');
  protected readonly confirmed = signal(false);

  constructor() {
    // Screen readers start reading at the new page's heading.
    afterNextRender(() => this.heading().nativeElement.focus());
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault(); // no page reload
    if (this.confirmForm().submitting()) return; // ignore double clicks
    this.error.set('');

    await submit(this.confirmForm, {
      action: async () => {
        const { email, code } = this.confirmation();
        try {
          await this.auth.verifyEmail(email.trim(), normalizeVerificationCode(code));
          this.confirmed.set(true);
          // The form is gone now, so the focus moves to the message that replaced it.
          afterNextRender(() => this.doneHeading()?.nativeElement.focus(), {
            injector: this.injector,
          });
        } catch (error) {
          this.error.set(errorMessage(error));
        }
      },
      onInvalid: () => this.confirmForm().errorSummary()[0]?.fieldTree().focusBoundControl(),
    });
  }

  private initialValues() {
    const query = inject(ActivatedRoute).snapshot.queryParamMap;
    return { email: query.get('email') ?? '', code: query.get('code') ?? '' };
  }
}