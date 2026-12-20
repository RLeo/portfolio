import { LANGUAGES, Language } from '@portfolio/shared';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The texts of the emails, with the places in each text that get a value, e.g. LINK for "{$LINK}".
 * The texts themselves are in the language files (apps/web/public/i18n), every language file has
 * to contain all of them.
 */
export const MAIL_TEXT_PLACEHOLDERS = {
  mailVerificationSubject: [],
  mailVerificationBody: ['CODE', 'HOURS', 'LINK'],
  mailAlreadyRegisteredSubject: [],
  mailAlreadyRegisteredBody: ['LINK'],
  mailPasswordResetSubject: [],
  mailPasswordResetBody: ['CODE', 'LINK', 'MINUTES'],
  mailNoAccountSubject: [],
  mailNoAccountBody: ['LINK'],
} as const satisfies Record<string, readonly string[]>;

export type MailTextId = keyof typeof MAIL_TEXT_PLACEHOLDERS;
export type MailTexts = Record<MailTextId, string>;
export type MailTranslations = Record<Language, MailTexts>;

const PLACEHOLDER = /\{\$([A-Z_0-9]+)\}/g;

/** The names of the places in a text that get a value, e.g. LINK for "{$LINK}". */
export const placeholdersOf = (text: string) =>
  [...text.matchAll(PLACEHOLDER)].map((match) => match[1]);

/** Puts the values into the places of a text. An unknown place stays as it is. */
export const fillIn = (text: string, values: Record<string, string>) =>
  text.replace(PLACEHOLDER, (placeholder, name: string) => values[name] ?? placeholder);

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
 * These are the files of the frontend: one file per language holds all texts. A missing file, a
 * missing text or a text without one of its placeholders stops the start, because the emails
 * would be useless.
 */
export function loadMailTranslations(folder: string): MailTranslations {
  const translations = {} as MailTranslations; // filled for every language in the loop

  for (const language of LANGUAGES) {
    const file = join(folder, `${language}.json`);
    // A missing file stops the start: the error of readFileSync names the file.
    const content = readFileSync(file, 'utf8');
    const stored = parseTranslations(content);
    if (!stored) throw new Error(`The language file ${file} is not valid JSON`);

    const texts = {} as MailTexts;
    for (const id of Object.keys(MAIL_TEXT_PLACEHOLDERS) as MailTextId[]) {
      const text = stored[id];
      if (typeof text !== 'string') {
        throw new Error(`The language file ${file} lacks the email text "${id}"`);
      }

      const missing = MAIL_TEXT_PLACEHOLDERS[id].filter(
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