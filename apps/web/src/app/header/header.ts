import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { LanguageService } from '../core/language.service';
import { LANGUAGES, Language } from '../core/languages';
import { THEMES, Theme, ThemeService } from '../core/theme.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  protected readonly auth = inject(AuthService);
  protected readonly language = inject(LanguageService);
  protected readonly theme = inject(ThemeService);

  protected readonly languages = LANGUAGES;
  // Each language is shown by its own name, so it can always be found.
  protected readonly languageNames: Record<Language, string> = { en: 'English', de: 'Deutsch' };

  protected onLanguageChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const language = LANGUAGES.find((item) => item === value);
    if (language) this.language.select(language);
  }

  protected onThemeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const theme = THEMES.find((item: Theme) => item === value);
    if (theme) this.theme.select(theme);
  }
}