import { join } from 'node:path';
import { createTransport } from 'nodemailer';
import { MailConfig } from './mail.config';
import { MailService } from './mail.service';
import { createMailTemplates } from './mail.templates';
import { loadMailTranslations } from './mail.translations';

jest.mock('nodemailer');

describe('MailService', () => {
  const sendMail = jest.fn();
  // The real language files, like in the running API.
  const templates = createMailTemplates(
    loadMailTranslations(join(__dirname, '../../../../web/public/i18n')),
  );
  const config: MailConfig = {
    host: 'smtp.example.com',
    port: 587,
    security: 'starttls',
    auth: { user: 'me', pass: 'secret' },
    from: 'noreply@example.com',
    appUrl: 'https://app.example.com',
  };

  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(createTransport).mockReturnValue({ sendMail } as never);
  });

  it.each([
    ['tls', { secure: true, requireTLS: false, ignoreTLS: false }],
    ['starttls', { secure: false, requireTLS: true, ignoreTLS: false }],
    ['none', { secure: false, requireTLS: false, ignoreTLS: true }],
  ] as const)('connects with security "%s"', (security, expected) => {
    new MailService({ ...config, security }, templates);

    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining(expected));
  });

  it('sends the code, and a link that fills in email and code', async () => {
    await new MailService(config, templates).sendVerificationMail(
      'ada+x@example.com',
      'en',
      'ABCDEFGHJKLM',
    );

    const mail = sendMail.mock.calls[0][0];
    expect(mail).toMatchObject({ from: 'noreply@example.com', to: 'ada+x@example.com' });
    expect(mail.text).toContain('ABCD-EFGH-JKLM');
    expect(mail.text).toContain(
      'https://app.example.com/verify-email?email=ada%2Bx%40example.com&code=ABCDEFGHJKLM',
    );
  });

  it('sends the sign-in link to someone who already has an account', async () => {
    await new MailService(config, templates).sendAlreadyRegisteredMail('ada@example.com', 'de');

    expect(sendMail.mock.calls[0][0].text).toContain('https://app.example.com/login');
  });

  it('sends the reset code, and a link to the reset page that fills in email and code', async () => {
    await new MailService(config, templates).sendPasswordResetMail(
      'ada@example.com',
      'en',
      'ABCDEFGHJKLM',
    );

    const mail = sendMail.mock.calls[0][0];
    expect(mail.text).toContain('ABCD-EFGH-JKLM');
    expect(mail.text).toContain(
      'https://app.example.com/reset-password?email=ada%40example.com&code=ABCDEFGHJKLM',
    );
  });

  it('sends the registration link to an address without account', async () => {
    await new MailService(config, templates).sendNoAccountMail('ada@example.com', 'de');

    expect(sendMail.mock.calls[0][0].text).toContain('https://app.example.com/register');
  });

  it('passes on a failed delivery', async () => {
    sendMail.mockRejectedValue(new Error('connection refused'));

    await expect(
      new MailService(config, templates).sendAlreadyRegisteredMail('a@b.de', 'en'),
    ).rejects.toThrow('connection refused');
  });
});