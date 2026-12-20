import { EMAIL_VERIFICATION_HOURS, PASSWORD_RESET_MINUTES } from '@portfolio/shared';
import { createMailTemplates } from './mail.templates';
import { MailTexts, MailTranslations } from './mail.translations';

describe('mail templates', () => {
  const link = 'https://app.example.com/verify-email?email=a%40b.de&code=ABCDEFGHJKLM';
  const CODE = 'ABCDEFGHJKLM';

  // Short texts of our own, so that these tests do not depend on the wording of the real files.
  const textsOf = (name: string): MailTexts => ({
    mailVerificationSubject: `${name} verification`,
    mailVerificationBody: `${name}: {$CODE} in {$HOURS} hours: {$LINK}`,
    mailAlreadyRegisteredSubject: `${name} already registered`,
    mailAlreadyRegisteredBody: `${name}: {$LINK}`,
    mailPasswordResetSubject: `${name} reset`,
    mailPasswordResetBody: `${name}: {$CODE} in {$MINUTES} minutes: {$LINK}`,
    mailNoAccountSubject: `${name} no account`,
    mailNoAccountBody: `${name}: {$LINK}`,
  });
  const translations: MailTranslations = { en: textsOf('EN'), de: textsOf('DE') };
  const templates = createMailTemplates(translations);

  it('uses the texts of the language and fills in the values', () => {
    expect(templates.verificationMail('en', CODE, link)).toEqual({
      subject: 'EN verification',
      text: `EN: ABCD-EFGH-JKLM in ${EMAIL_VERIFICATION_HOURS} hours: ${link}`, // the code in groups, as it is easier to read
    });
    expect(templates.verificationMail('de', CODE, link).subject).toBe('DE verification');
  });

  it('puts the sign-in link into the "already registered" mail', () => {
    const { subject, text } = templates.alreadyRegisteredMail('de', 'https://app.example.com/login');

    expect(subject).toBe('DE already registered');
    expect(text).toBe('DE: https://app.example.com/login');
  });

  it('puts code, link and validity into the password reset mail', () => {
    const { subject, text } = templates.passwordResetMail('en', CODE, 'https://app.example.com/reset');

    expect(subject).toBe('EN reset');
    expect(text).toBe(
      `EN: ABCD-EFGH-JKLM in ${PASSWORD_RESET_MINUTES} minutes: https://app.example.com/reset`,
    );
  });

  it('puts the registration link into the "no account" mail', () => {
    const { subject, text } = templates.noAccountMail('en', 'https://app.example.com/register');

    expect(subject).toBe('EN no account');
    expect(text).toBe('EN: https://app.example.com/register');
  });
});