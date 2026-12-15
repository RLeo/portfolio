import { registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { loadTranslations } from '@angular/localize';
import { Language } from './languages';

/** Must finish before the app starts, because texts are translated only once. */
export async function loadLanguage(document: Document, language: Language): Promise<void> {
  let active: Language = 'en';

  if (language === 'de') {
    try {
      const response = await fetch('i18n/de.json');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const file = await response.json();
      loadTranslations(file.translations);
      registerLocaleData(localeDe); // formats for dates and numbers
      active = language;
    } catch (error) {
      // The app still works with the English texts.
      console.error('Could not load translations', error);
    }
  }

  $localize.locale = active; // Angular derives LOCALE_ID from this
  document.documentElement.lang = active; // for screen readers
}