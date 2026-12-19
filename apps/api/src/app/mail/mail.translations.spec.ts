import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMailTemplates } from './mail.templates';
import { loadMailTranslations } from './mail.translations';

describe('loadMailTranslations', () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'i18n-'));
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  const writeGerman = (translations: object) =>
    writeFileSync(join(folder, 'de.json'), JSON.stringify({ locale: 'de', translations }));

  it('takes only the email texts from the language file', () => {
    writeGerman({ loginTitle: 'Anmelden', mailVerificationSubject: 'Betreff' });

    expect(loadMailTranslations(folder)).toEqual({ de: { mailVerificationSubject: 'Betreff' } });
  });

  it('accepts a language file without email texts, English is used then', () => {
    writeGerman({ loginTitle: 'Anmelden' });

    expect(loadMailTranslations(folder)).toEqual({ de: {} });
  });

  it('stops with the file name when a language file is missing or broken', () => {
    expect(() => loadMailTranslations(folder)).toThrow(join(folder, 'de.json'));

    writeFileSync(join(folder, 'de.json'), '{ not json');
    expect(() => loadMailTranslations(folder)).toThrow('is not valid JSON');
  });

  it('stops when a translation lacks a placeholder, because the mail would be useless', () => {
    writeGerman({ mailVerificationBody: 'Bitte bestätigen, ohne Link.' });

    expect(() => loadMailTranslations(folder)).toThrow('mailVerificationBody');
    expect(() => loadMailTranslations(folder)).toThrow('{$CODE}, {$HOURS}, {$LINK}');
  });

  // The real language files of the project, the ones a translator edits.
  it('accepts the real German file and writes the German mails from it', () => {
    const real = join(__dirname, '../../../../web/public/i18n');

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