import { readMailConfig } from './mail.config';

const required = {
  SMTP_HOST: 'smtp.example.com',
  MAIL_FROM: 'noreply@example.com',
  APP_BASE_URL: 'https://app.example.com/',
};

describe('readMailConfig', () => {
  it('uses safe defaults: STARTTLS on port 587, no slash at the end of the app address', () => {
    expect(readMailConfig(required)).toEqual({
      host: 'smtp.example.com',
      port: 587,
      security: 'starttls',
      auth: undefined,
      from: 'noreply@example.com',
      appUrl: 'https://app.example.com',
    });
  });

  it.each([
    ['tls', 465],
    ['starttls', 587],
    ['none', 1025],
  ])('picks the default port for %s', (security, port) => {
    expect(readMailConfig({ ...required, SMTP_SECURITY: security }).port).toBe(port);
  });

  it('reads port and login', () => {
    const config = readMailConfig({
      ...required,
      SMTP_PORT: '2525',
      SMTP_USER: 'me',
      SMTP_PASSWORD: 'secret',
    });

    expect(config).toMatchObject({ port: 2525, auth: { user: 'me', pass: 'secret' } });
  });

  it('names every problem at once', () => {
    expect(() => readMailConfig({})).toThrow(
      'SMTP_HOST is missing; MAIL_FROM is missing; APP_BASE_URL is missing',
    );
  });

  it.each([
    [{ APP_BASE_URL: 'app.example.com' }, 'APP_BASE_URL must start with'],
    [{ SMTP_SECURITY: 'ssl' }, 'SMTP_SECURITY must be'],
    [{ SMTP_PORT: 'abc' }, 'SMTP_PORT is not a valid port'],
    [{ SMTP_PORT: '70000' }, 'SMTP_PORT is not a valid port'],
    [{ SMTP_USER: 'me' }, 'SMTP_USER and SMTP_PASSWORD must be set together'],
  ])('rejects %j', (change, message) => {
    expect(() => readMailConfig({ ...required, ...change })).toThrow(message);
  });
});