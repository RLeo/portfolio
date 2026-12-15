import { createPreference } from './preference';

// English is the language of the texts in the templates.
export const LANGUAGES = ['en', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];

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