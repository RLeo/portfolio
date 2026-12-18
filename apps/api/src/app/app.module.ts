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

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: process.env['WEB_ROOT'] ?? join(process.cwd(), 'web'),
      exclude: ['/api/{*path}'],
    }),
    ThrottlerModule.forRoot([LOGIN_LIMIT.default]),
  ],
  controllers: [AppController, AuthController, HealthController],
  providers: [AppService, AuthService, AuthThrottlerGuard,PrismaService, AdminBootstrapService],
})
export class AppModule { }
