import { AppModule } from './app.module';
import { AuthController } from './auth/auth.controller';

jest.mock('./prisma/prisma.service', () => ({ PrismaService: class {} }));

describe('AppModule', () => {
  it('registers the auth endpoints', () => {
    expect(Reflect.getMetadata('controllers', AppModule)).toContain(AuthController);
  });
});