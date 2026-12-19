import { Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { FormField, email, form, maxLength, required, submit } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMAIL_MAX_LENGTH } from '@portfolio/shared';
import { AuthService } from '../auth/auth.service';
import { errorMessage } from '../auth/error-message';
import { LanguageService } from '../core/language.service';

@Component({
  selector: 'app-forgot-password',
  imports: [FormField, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: '../styles/form.scss',
})
export class ForgotPassword {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService).language;
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  // The login page passes on the address that was typed there.
  private readonly request = signal({
    email: inject(ActivatedRoute).snapshot.queryParamMap.get('email') ?? '',
  });
  protected readonly forgotForm = form(this.request, (path) => {
    required(path.email);
    email(path.email);
    maxLength(path.email, EMAIL_MAX_LENGTH);
  });

  protected readonly error = signal('');

  constructor() {
    // Screen readers start reading at the new page's heading.
    afterNextRender(() => this.heading().nativeElement.focus());
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault(); // no page reload
    if (this.forgotForm().submitting()) return; // ignore double clicks
    this.error.set('');

    await submit(this.forgotForm, {
      action: async () => {
        const address = this.request().email.trim();
        try {
          await this.auth.forgotPassword(address, this.language);
          // The next page is the same whether or not there is an account for the address.
          await this.router.navigate(['/reset-password'], { queryParams: { email: address } });
        } catch (error) {
          this.error.set(errorMessage(error));
        }
      },
      onInvalid: () => this.forgotForm().errorSummary()[0]?.fieldTree().focusBoundControl(),
    });
  }
}