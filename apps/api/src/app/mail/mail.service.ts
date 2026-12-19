import { Inject, Injectable } from '@nestjs/common';
import type { Language } from '@portfolio/shared';
import { createTransport, Transporter } from 'nodemailer';
import { MAIL_CONFIG, MailConfig } from './mail.config';
import { MAIL_TEMPLATES, MailContent, MailTemplates } from './mail.templates';

@Injectable()
export class MailService {
  private readonly transport: Transporter;

  constructor(
    @Inject(MAIL_CONFIG) private readonly config: MailConfig,
    @Inject(MAIL_TEMPLATES) private readonly templates: MailTemplates,
  ) {
    this.transport = createTransport({
      host: config.host,
      port: config.port,
      secure: config.security === 'tls',
      requireTLS: config.security === 'starttls', // never send the login unencrypted
      ignoreTLS: config.security === 'none',
      auth: config.auth,
    });
  }

  sendVerificationMail(to: string, language: Language, code: string) {
    // The link only fills in the fields of the page. Typing the code works without it.
    const query = `email=${encodeURIComponent(to)}&code=${code}`;
    const link = `${this.config.appUrl}/verify-email?${query}`;
    return this.send(to, this.templates.verificationMail(language, code, link));
  }

  sendAlreadyRegisteredMail(to: string, language: Language) {
    return this.send(
      to,
      this.templates.alreadyRegisteredMail(language, `${this.config.appUrl}/login`),
    );
  }

  sendPasswordResetMail(to: string, language: Language, code: string) {
    // The link only fills in the fields of the page. Typing the code works without it.
    const query = `email=${encodeURIComponent(to)}&code=${code}`;
    const link = `${this.config.appUrl}/reset-password?${query}`;
    return this.send(to, this.templates.passwordResetMail(language, code, link));
  }

  sendNoAccountMail(to: string, language: Language) {
    return this.send(to, this.templates.noAccountMail(language, `${this.config.appUrl}/register`));
  }

  private async send(to: string, { subject, text }: MailContent): Promise<void> {
    await this.transport.sendMail({ from: this.config.from, to, subject, text });
  }
}