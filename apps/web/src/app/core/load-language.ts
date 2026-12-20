import { registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { loadTranslations } from '@angular/localize';
import { Language } from './languages';

// Formats for dates and numbers. English is built into Angular.
const LOCALE_DATA: Partial<Record<Language, unknown[]>> = { de: localeDe };

/**
 * Must finish before the app starts, because texts are translated only once.
 * The texts come from the language file (i18n/<language>.json). The English texts in the code
 * are only the backup: they are used for a text that is missing in the file, or for all texts if
 * the file cannot be loaded.
 */
export async function loadLanguage(document: Document, language: Language): Promise<void> {
  let active: Language = 'en';

  try {
    const response = await fetch(`i18n/${language}.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const file = await response.json();
    loadTranslations(file.translations);
    const localeData = LOCALE_DATA[language];
    if (localeData) registerLocaleData(localeData);
    active = language;
  } catch (error) {
    // The app still works with the English texts from the code.
    console.error('Could not load translations', error);
  }

  $localize.locale = active; // Angular derives LOCALE_ID from this
  document.documentElement.lang = active; // for screen readers
}