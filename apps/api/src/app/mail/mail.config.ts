export const MAIL_CONFIG = 'MAIL_CONFIG';

export interface MailConfig {
  host: string;
  port: number;
  /** tls: encrypted from the start (port 465). starttls: switches to encryption. none: only for development. */
  security: 'tls' | 'starttls' | 'none';
  auth?: { user: string; pass: string };
  /** Sender, e.g. noreply@example.com */
  from: string;
  /** Address of the web app, the start of every link in an email. No slash at the end. */
  appUrl: string;
}

const DEFAULT_PORTS = { tls: 465, starttls: 587, none: 1025 };

/** Reads the mail settings from the environment variables and names every problem at once. */
export function readMailConfig(env: NodeJS.ProcessEnv): MailConfig {
  const problems: string[] = [];
  const text = (name: string) => env[name]?.trim() || undefined;

  const host = text('SMTP_HOST');
  const from = text('MAIL_FROM');
  const appUrl = text('APP_BASE_URL');
  if (!host) problems.push('SMTP_HOST is missing');
  if (!from) problems.push('MAIL_FROM is missing');
  if (!appUrl) problems.push('APP_BASE_URL is missing');
  else if (!/^https?:\/\/[^/]+/.test(appUrl))
    problems.push('APP_BASE_URL must start with http:// or https://');

  const security = text('SMTP_SECURITY') ?? 'starttls';
  if (security !== 'tls' && security !== 'starttls' && security !== 'none') {
    problems.push('SMTP_SECURITY must be tls, starttls or none');
  }

  const portText = text('SMTP_PORT');
  const port =
    portText === undefined
      ? DEFAULT_PORTS[security as keyof typeof DEFAULT_PORTS]
      : Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    problems.push('SMTP_PORT is not a valid port');

  const user = text('SMTP_USER');
  const pass = env['SMTP_PASSWORD'];
  if (!user !== !pass) problems.push('SMTP_USER and SMTP_PASSWORD must be set together');

  if (problems.length > 0) throw new Error(`Invalid mail settings: ${problems.join('; ')}`);

  return {
    host: host as string,
    port,
    security: security as MailConfig['security'],
    auth: user && pass ? { user, pass } : undefined,
    from: from as string,
    appUrl: (appUrl as string).replace(/\/+$/, ''),
  };
}