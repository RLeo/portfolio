import { DOCUMENT, Injectable, InjectionToken, inject } from '@angular/core';
import { Language, createLanguagePreference } from './languages';

// A token, so that tests can replace the real reload.
export const RELOAD_PAGE = new InjectionToken<() => void>('RELOAD_PAGE', {
  providedIn: 'root',
  factory: () => {
    const document = inject(DOCUMENT);
    return () => document.defaultView?.location.reload();
  },
});

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly preference = createLanguagePreference(inject(DOCUMENT));
  private readonly reloadPage = inject(RELOAD_PAGE);

  /** Language of the texts on screen. It only changes with a reload. */
  readonly language: Language = this.preference.value();

  select(language: Language): void {
    this.preference.select(language);
    if (language !== this.language) this.reloadPage();
  }
}