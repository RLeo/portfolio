import { DOCUMENT, Injectable, effect, inject } from '@angular/core';
import { createPreference } from './preference';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly preference = createPreference<Theme>(this.document, 'theme', THEMES, 'system');

  readonly theme = this.preference.value;

  constructor() {
    // Without the attribute, CSS follows the OS setting (see styles.scss).
    effect(() => {
      const root = this.document.documentElement;
      const theme = this.theme();
      if (theme === 'system') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', theme);
    });
  }

  select(theme: Theme): void {
    this.preference.select(theme);
  }

  setUserTheme(theme: Theme | null): void {
    this.preference.setUserValue(theme);
  }
}