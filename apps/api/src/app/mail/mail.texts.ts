// The English source texts of the emails, like the English texts in the templates of the frontend.
// Other languages come from the language files in apps/web/public/i18n (the same ids), see
// mail.translations.ts. {$NAME} marks a place where a value is filled in.
export const ENGLISH_MAIL_TEXTS = {
  mailVerificationSubject: 'Please confirm your email address',
    mailVerificationBody: [
    'Hello,',
    '',
    'someone registered at Portfolio with this email address.',
    'To activate the account, enter this code on the confirmation page of Portfolio:',
    '',
    '{$CODE}',
    '',
    'The code works for {$HOURS} hours. If you like, this link fills in the code for you:',
    '',
    '{$LINK}',
    '',
    'If this was not you, you can ignore this email. Nothing happens without the code.',
  ].join('\n'),
  mailAlreadyRegisteredSubject: 'You already have an account at Portfolio',
  mailAlreadyRegisteredBody: [
    'Hello,',
    '',
    'someone tried to register at Portfolio with this email address.',
    'An account for it already exists. If this was you, you can simply sign in:',
    '',
    '{$LINK}',
    '',
    'If this was not you, you do not have to do anything.',
  ].join('\n'),
    mailPasswordResetSubject: 'Reset your password',
  mailPasswordResetBody: [
    'Hello,',
    '',
    'someone asked to reset the password of the Portfolio account for this email address.',
    'To choose a new password, enter this code on the "Reset password" page of Portfolio:',
    '',
    '{$CODE}',
    '',
    'The code works for {$MINUTES} minutes. If you like, this link fills in the code for you:',
    '',
    '{$LINK}',
    '',
    'If this was not you, you can ignore this email. Your password stays as it is.',
  ].join('\n'),
  mailNoAccountSubject: 'There is no account at Portfolio for this address',
  mailNoAccountBody: [
    'Hello,',
    '',
    'someone asked to reset a password at Portfolio for this email address,',
    'but there is no account for it. If you want to create one, you can register here:',
    '',
    '{$LINK}',
    '',
    'If this was not you, you do not have to do anything.',
  ].join('\n'),
};

export type MailTextId = keyof typeof ENGLISH_MAIL_TEXTS;
export type MailTexts = Partial<Record<MailTextId, string>>;

const PLACEHOLDER = /\{\$([A-Z_0-9]+)\}/g;

/** The names of the places in a text that get a value, e.g. LINK for "{$LINK}". */
export const placeholdersOf = (text: string) =>
  [...text.matchAll(PLACEHOLDER)].map((match) => match[1]);

export const fillIn = (text: string, values: Record<string, string>) =>
  text.replace(PLACEHOLDER, (placeholder, name: string) => values[name] ?? placeholder);