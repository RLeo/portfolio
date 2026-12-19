import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'node:path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { PrismaService } from './prisma/prisma.service';
import { HealthController } from './health/health.controller';
import { AdminBootstrapService } from './users/admin-bootstrap.service';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthThrottlerGuard, LOGIN_LIMIT } from './auth/auth.throttle';
import { MAIL_CONFIG, readMailConfig } from './mail/mail.config';
import { MailService } from './mail/mail.service';
import { createMailTemplates, MAIL_TEMPLATES } from './mail/mail.templates';
import { loadMailTranslations } from './mail/mail.translations';

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: process.env['WEB_ROOT'] ?? join(process.cwd(), 'web'),
      exclude: ['/api/{*path}'],
    }),
    ThrottlerModule.forRoot([LOGIN_LIMIT.default]),
  ],
  controllers: [AppController, AuthController, HealthController],
    providers: [
    AppService,
    AuthService,
    AuthThrottlerGuard,
    MailService,
    // Stops the start with a clear message if the mail settings are missing.
    { provide: MAIL_CONFIG, useFactory: () => readMailConfig(process.env) },
    // The email texts come from the language files of the frontend, copied into the build.
    {
      provide: MAIL_TEMPLATES,
      useFactory: () => createMailTemplates(loadMailTranslations(join(__dirname, 'i18n'))),
    },
    PrismaService,
    AdminBootstrapService,
  ],
})
export class AppModule { }
