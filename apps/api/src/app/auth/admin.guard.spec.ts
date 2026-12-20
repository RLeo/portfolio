import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AdminGuard, AdminRequest } from './admin.guard';
import { AuthService } from './auth.service';

describe('AdminGuard', () => {
  const auth = { findUser: jest.fn() };
  let guard: AdminGuard;

  const contextFor = (request: object) =>
    ({ switchToHttp: () => ({ getRequest: () => request }) }) as unknown as ExecutionContext;
  const requestWith = (cookie?: string) => ({ headers: { cookie } });

  beforeEach(() => {
    jest.resetAllMocks();
    guard = new AdminGuard(auth as unknown as AuthService);
  });

  it('answers 401 without a session cookie', async () => {
    await expect(guard.canActivate(contextFor(requestWith()))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(auth.findUser).not.toHaveBeenCalled();
  });

  it('answers 401 if the session is unknown or expired', async () => {
    auth.findUser.mockResolvedValue(null);
    await expect(guard.canActivate(contextFor(requestWith('session=abc')))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('answers 403 for a normal user', async () => {
    auth.findUser.mockResolvedValue({ id: '1', role: 'USER' });
    await expect(guard.canActivate(contextFor(requestWith('session=abc')))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('lets an admin through and remembers the admin id', async () => {
    auth.findUser.mockResolvedValue({ id: 'admin-1', role: 'ADMIN' });
    const request = requestWith('session=abc');

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect((request as unknown as AdminRequest).adminId).toBe('admin-1');
    expect(auth.findUser).toHaveBeenCalledWith('abc');
  });
});