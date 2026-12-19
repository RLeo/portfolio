import { LANGUAGES, type Language } from '@portfolio/shared';
import { createPreference } from './preference';

// The list lives in the shared library, because the API writes emails in these languages too.
export { LANGUAGES, type Language };

/** First supported browser language, English if none matches. */
export function detectLanguage(browserLanguages: readonly string[]): Language {
  for (const tag of browserLanguages) {
    // "de-AT" -> "de"
    const match = LANGUAGES.find((language) => language === tag.split('-')[0]);
    if (match) return match;
  }
  return 'en';
}

export function createLanguagePreference(document: Document) {
  return createPreference<Language>(
    document,
    'language',
    LANGUAGES,
    detectLanguage(document.defaultView?.navigator.languages ?? []),
  );
}