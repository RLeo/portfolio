import { EMAIL_VERIFICATION_HOURS, PASSWORD_RESET_MINUTES } from '@portfolio/shared'
import { createMailTemplates } from './mail.templates';

describe('mail templates', () => {
  const link = 'https://app.example.com/verify-email?email=a%40b.de&code=ABCDEFGHJKLM';
  const CODE = 'ABCDEFGHJKLM';
  const english = createMailTemplates({});

  it('writes English without a language file', () => {
    const { subject, text } = english.verificationMail('en', CODE, link);

    expect(subject).toBe('Please confirm your email address');
    expect(text).toContain('ABCD-EFGH-JKLM'); // the code in groups, as it is easier to read
    expect(text).toContain(link);
    expect(text).toContain(`${EMAIL_VERIFICATION_HOURS} hours`);
    expect(text).not.toContain('{$');
  });

  it('puts the sign-in link into the "already registered" mail', () => {
    const { text } = english.alreadyRegisteredMail('en', 'https://app.example.com/login');

    expect(text).toContain('https://app.example.com/login');
    expect(text).not.toContain('{$');
  });

  it('uses the texts of the language file and fills in the values', () => {
    const templates = createMailTemplates({
      de: {
        mailVerificationSubject: 'Betreff',
        mailVerificationBody: '{$CODE} in {$HOURS} Stunden: {$LINK}',
      },
    });

    expect(templates.verificationMail('de', CODE, link)).toEqual({
      subject: 'Betreff',
      text: `ABCD-EFGH-JKLM in ${EMAIL_VERIFICATION_HOURS} Stunden: ${link}`,
    });
  });

  it('falls back to English for a text the language file does not have', () => {
    const templates = createMailTemplates({ de: { mailVerificationSubject: 'Betreff' } });

    expect(templates.verificationMail('de', CODE, link).text).toContain(
      'someone registered at Portfolio',
    );
    expect(templates.alreadyRegisteredMail('de', 'x').subject).toBe(
      'You already have an account at Portfolio',
    );
  });

  it('puts code, link and validity into the password reset mail', () => {
    const { subject, text } = english.passwordResetMail('en', CODE, 'https://app.example.com/reset');

    expect(subject).toBe('Reset your password');
    expect(text).toContain('ABCD-EFGH-JKLM');
    expect(text).toContain('https://app.example.com/reset');
    expect(text).toContain(`${PASSWORD_RESET_MINUTES} minutes`);
    expect(text).not.toContain('{$');
  });

  it('puts the registration link into the "no account" mail', () => {
    const { text } = english.noAccountMail('en', 'https://app.example.com/register');

    expect(text).toContain('https://app.example.com/register');
    expect(text).not.toContain('{$');
  });
});