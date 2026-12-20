import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiError } from '@portfolio/shared';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { readToken } from './session-cookie';

/** A request that passed the AdminGuard. The guard stores the id of the admin here. */
export type AdminRequest = Request & { adminId: string };

/** Lets only logged-in admins through. The role is read from the database on every request. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    const token = readToken(request);
    const user = token ? await this.auth.findUser(token) : null;

    if (!user) {
      throw new UnauthorizedException({
        code: 'auth.not_authenticated',
        message: 'Not authenticated',
      } satisfies ApiError);
    }
    if (user.role !== 'ADMIN') {
      throw new ForbiddenException({
        code: 'auth.forbidden',
        message: 'Admin rights are required',
      } satisfies ApiError);
    }

    request.adminId = user.id;
    return true;
  }
}