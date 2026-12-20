import { LANGUAGES } from '@portfolio/shared';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMailTemplates } from './mail.templates';
import {
  fillIn,
  loadMailTranslations,
  MAIL_TEXT_PLACEHOLDERS,
  placeholdersOf,
} from './mail.translations';

describe('placeholders', () => {
  it('finds the names of the places that get a value', () => {
    expect(placeholdersOf('{$CODE} for {$HOURS} hours: {$LINK}')).toEqual(['CODE', 'HOURS', 'LINK']);
    expect(placeholdersOf('no places')).toEqual([]);
  });

  it('fills in the values and leaves unknown places as they are', () => {
    expect(fillIn('{$CODE} at {$LINK}', { CODE: 'ABC' })).toBe('ABC at {$LINK}');
  });
});

describe('loadMailTranslations', () => {
  let folder: string;

  // All email texts, with the placeholders they need.
  const completeTexts = {
    mailVerificationSubject: 'Subject 1',
    mailVerificationBody: '{$CODE} {$HOURS} {$LINK}',
    mailAlreadyRegisteredSubject: 'Subject 2',
    mailAlreadyRegisteredBody: '{$LINK}',
    mailPasswordResetSubject: 'Subject 3',
    mailPasswordResetBody: '{$CODE} {$LINK} {$MINUTES}',
    mailNoAccountSubject: 'Subject 4',
    mailNoAccountBody: '{$LINK}',
  };

  const writeLanguage = (language: string, translations: object) =>
    writeFileSync(join(folder, `${language}.json`), JSON.stringify({ locale: language, translations }));

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'i18n-'));
    writeLanguage('en', completeTexts);
    writeLanguage('de', completeTexts);
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it('takes only the email texts from the language files', () => {
    writeLanguage('de', { ...completeTexts, loginTitle: 'Anmelden', mailNoAccountSubject: 'Betreff' });

    const translations = loadMailTranslations(folder);

    expect(translations.en).toEqual(completeTexts);
    expect(translations.de).toEqual({ ...completeTexts, mailNoAccountSubject: 'Betreff' });
  });

  it('stops with the file name and the id if an email text is missing', () => {
    const { mailNoAccountBody: _left, ...withoutOne } = completeTexts;
    writeLanguage('de', withoutOne);

    expect(() => loadMailTranslations(folder)).toThrow(join(folder, 'de.json'));
    expect(() => loadMailTranslations(folder)).toThrow('"mailNoAccountBody"');
  });

  it('stops with the file name when a language file is missing or broken', () => {
    rmSync(join(folder, 'en.json'));
    expect(() => loadMailTranslations(folder)).toThrow(join(folder, 'en.json'));
    writeLanguage('en', completeTexts);

    writeFileSync(join(folder, 'de.json'), '{ not json');
    expect(() => loadMailTranslations(folder)).toThrow('is not valid JSON');
  });

  it('stops when a translation lacks a placeholder, because the mail would be useless', () => {
    writeLanguage('de', { ...completeTexts, mailVerificationBody: 'Bitte bestätigen, ohne Link.' });

    expect(() => loadMailTranslations(folder)).toThrow('mailVerificationBody');
    expect(() => loadMailTranslations(folder)).toThrow('{$CODE}, {$HOURS}, {$LINK}');
  });

  describe('the real language files of the project, the ones a translator edits', () => {
    const real = join(__dirname, '../../../../web/public/i18n');

    it('contain every email text in every language', () => {
      const translations = loadMailTranslations(real); // stops if a text or placeholder is missing

      for (const language of LANGUAGES) {
        expect(Object.keys(translations[language]).sort()).toEqual(
          Object.keys(MAIL_TEXT_PLACEHOLDERS).sort(),
        );
      }
    });

    it('write the English mails', () => {
      const templates = createMailTemplates(loadMailTranslations(real));

      const { subject, text } = templates.verificationMail('en', 'ABCDEFGHJKLM', 'https://app.example.com/x');
      expect(subject).toContain('confirm your email address');
      expect(text).toContain('ABCD-EFGH-JKLM');
      expect(text).toContain('https://app.example.com/x');
      expect(text).not.toContain('{$');
    });

    it('write the German mails', () => {
      const templates = createMailTemplates(loadMailTranslations(real));

      const { subject, text } = templates.verificationMail('de', 'ABCDEFGHJKLM', 'https://app.example.com/x');
      expect(subject).toContain('bestätige');
      expect(text).toContain('ABCD-EFGH-JKLM');
      expect(text).toContain('https://app.example.com/x');
      expect(text).not.toContain('{$');

      const reset = templates.passwordResetMail('de', 'ABCDEFGHJKLM', 'https://app.example.com/r');
      expect(reset.subject).toContain('zurücksetzen');
      expect(reset.text).toContain('ABCD-EFGH-JKLM');
      expect(reset.text).not.toContain('{$');
      expect(templates.noAccountMail('de', 'https://app.example.com/register').text).toContain(
        'https://app.example.com/register',
      );
      expect(templates.alreadyRegisteredMail('de', 'https://app.example.com/login').text).toContain(
        'https://app.example.com/login',
      );
    });
  });
});