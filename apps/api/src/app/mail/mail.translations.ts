import { LANGUAGES, Language } from '@portfolio/shared';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENGLISH_MAIL_TEXTS, MailTextId, MailTexts, placeholdersOf } from './mail.texts';

export type MailTranslations = Partial<Record<Language, MailTexts>>;

/** The texts of a language file, or nothing if the file is not valid JSON. */
function parseTranslations(content: string): Record<string, unknown> | undefined {
  try {
    return JSON.parse(content).translations ?? {};
  } catch {
    return undefined;
  }
}

/**
 * Reads the email texts from the language files (<language>.json) in the given folder.
 * These are the files of the frontend: one file per language holds all texts.
 * A broken file stops the start, because a mail without its link would be useless.
 */
export function loadMailTranslations(folder: string): MailTranslations {
  const translations: MailTranslations = {};

  for (const language of LANGUAGES) {
    if (language === 'en') continue; // English is the source text in the code

    const file = join(folder, `${language}.json`);
    // A missing file stops the start: the error of readFileSync names the file.
    const content = readFileSync(file, 'utf8');
    const stored = parseTranslations(content);
    if (!stored) throw new Error(`The language file ${file} is not valid JSON`);

    const texts: MailTexts = {};
    for (const id of Object.keys(ENGLISH_MAIL_TEXTS) as MailTextId[]) {
      const text = stored[id];
      if (typeof text !== 'string') continue; // missing: the English text is used

      const missing = placeholdersOf(ENGLISH_MAIL_TEXTS[id]).filter(
        (name) => !placeholdersOf(text).includes(name),
      );
      if (missing.length > 0) {
        throw new Error(
          `The text "${id}" in ${file} lacks the placeholders: ${missing.map((n) => `{$${n}}`).join(', ')}`,
        );
      }
      texts[id] = text;
    }
    translations[language] = texts;
  }
  return translations;
}