import { 
  EMAIL_VERIFICATION_HOURS, 
  Language, 
  formatVerificationCode 
} from '@portfolio/shared';
import { ENGLISH_MAIL_TEXTS, fillIn, MailTextId } from './mail.texts';
import { MailTranslations } from './mail.translations';

export const MAIL_TEMPLATES = 'MAIL_TEMPLATES';

export interface MailContent {
  subject: string;
  text: string;
}

export interface MailTemplates {
  verificationMail(language: Language, code: string, link: string): MailContent;
  alreadyRegisteredMail(language: Language, loginLink: string): MailContent;
}

// Plain text only: every mail program shows it and screen readers read it well.
export function createMailTemplates(translations: MailTranslations): MailTemplates {
  // A text that is missing in the language file falls back to English.
  const text = (language: Language, id: MailTextId, values: Record<string, string> = {}) =>
    fillIn(translations[language]?.[id] ?? ENGLISH_MAIL_TEXTS[id], values);

  return {
    verificationMail: (language, code, link) => ({
      subject: text(language, 'mailVerificationSubject'),
      text: text(language, 'mailVerificationBody', {
        CODE: formatVerificationCode(code),
        LINK: link,
        HOURS: String(EMAIL_VERIFICATION_HOURS),
      }),
    }),
    alreadyRegisteredMail: (language, loginLink) => ({
      subject: text(language, 'mailAlreadyRegisteredSubject'),
      text: text(language, 'mailAlreadyRegisteredBody', { LINK: loginLink }),
    }),
  };
}