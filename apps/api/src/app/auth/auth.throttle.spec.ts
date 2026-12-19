import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { 
  AuthThrottlerGuard, 
  FORGOT_PASSWORD_LIMIT, 
  LOGIN_LIMIT, 
  REGISTER_LIMIT, 
  RESET_PASSWORD_LIMIT, 
  VERIFY_EMAIL_LIMIT 
} from './auth.throttle';


// Real HTTP requests against the real controller, only the service is replaced.
describe('request limits', () => {
  const user = { id: '1', email: 'a@b.de', displayName: 'Ada', role: 'USER' };
  const auth = {
    login: jest.fn(),
    register: jest.fn(),
    verifyEmail: jest.fn(),
    requestPasswordReset: jest.fn(),
    resetPassword: jest.fn(),
  };
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeEach(async () => {
    auth.login.mockResolvedValue({ token: 'abc', user });
    auth.register.mockResolvedValue({ token: 'abc', user });

    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([LOGIN_LIMIT.default])],
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: auth }, AuthThrottlerGuard],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    app.set('trust proxy', 1); // as behind one reverse proxy
    await app.listen(0);
    baseUrl = await app.getUrl();
  });

  afterEach(() => (app as INestApplication).close());

  const post = (path: string, clientIp: string, body: object) =>
    fetch(`${baseUrl}/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': clientIp },
      body: JSON.stringify(body),
    });
  const login = (clientIp: string) =>
    post('login', clientIp, { email: 'a@b.de', password: 'secret' });
  const register = (clientIp: string) =>
    post('register', clientIp, { email: 'a@b.de', displayName: 'Ada', password: 'a-long-password' });

  async function useUp(send: (clientIp: string) => Promise<Response>, limit: number, ip: string) {
    for (let i = 0; i < limit; i++) expect((await send(ip)).status).toBeLessThan(400);
  }

  it('blocks a login after the limit with a translatable error', async () => {
    await useUp(login, LOGIN_LIMIT.default.limit, '10.0.0.1');

    const blocked = await login('10.0.0.1');

    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toMatchObject({ code: 'auth.too_many_requests' });
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(auth.login).toHaveBeenCalledTimes(LOGIN_LIMIT.default.limit);
  });

  it('blocks a registration after its own, stricter limit', async () => {
    await useUp(register, REGISTER_LIMIT.default.limit, '10.0.0.1');

    expect((await register('10.0.0.1')).status).toBe(429);
  });

  it('counts login and registration separately', async () => {
    await useUp(login, LOGIN_LIMIT.default.limit, '10.0.0.1');

    expect((await register('10.0.0.1')).status).toBe(202);
  });

  it('counts every client address on its own', async () => {
    await useUp(login, LOGIN_LIMIT.default.limit, '10.0.0.1');

    expect((await login('10.0.0.2')).status).toBe(200);
  });

  it('blocks guessing of the confirmation code', async () => {
    const verify = (clientIp: string) =>
      post('verify-email', clientIp, { email: 'a@b.de', code: 'ABCDEFGHJKLM' });
    await useUp(verify, VERIFY_EMAIL_LIMIT.default.limit, '10.0.0.1');

    expect((await verify('10.0.0.1')).status).toBe(429);
  });

  it('blocks requests for reset codes, strictly, as every one of them sends an email', async () => {
    const forgot = (clientIp: string) => post('forgot-password', clientIp, { email: 'a@b.de' });
    await useUp(forgot, FORGOT_PASSWORD_LIMIT.default.limit, '10.0.0.1');

    expect((await forgot('10.0.0.1')).status).toBe(429);
  });

  it('blocks guessing of the reset code', async () => {
    const reset = (clientIp: string) =>
      post('reset-password', clientIp, {
        email: 'a@b.de',
        code: 'ABCDEFGHJKLM',
        password: 'a-long-password',
      });
    await useUp(reset, RESET_PASSWORD_LIMIT.default.limit, '10.0.0.1');

    expect((await reset('10.0.0.1')).status).toBe(429);
  });
});