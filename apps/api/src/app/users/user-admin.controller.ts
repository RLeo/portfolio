import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiError, isUserRole } from '@portfolio/shared';
import { AdminGuard, AdminRequest } from '../auth/admin.guard';
import { UserAdminService, userNotFound } from './user-admin.service';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// An id that is no UUID cannot exist. Checking here keeps the database from throwing.
const requireUserId = (id: string) => {
  if (!UUID_PATTERN.test(id)) throw userNotFound();
  return id;
};

@Controller('admin/users')
@UseGuards(AdminGuard)
export class UserAdminController {
  constructor(private readonly users: UserAdminService) {}

  @Get()
  list() {
    return this.users.list();
  }

  @Patch(':id/role')
  changeRole(
    @Param('id') id: string,
    @Body() body: { role?: unknown } | undefined,
    @Req() request: AdminRequest,
  ) {
    const role = body?.role;
    if (!isUserRole(role)) {
      throw new BadRequestException({
        code: 'admin.invalid_role',
        message: 'role must be USER or ADMIN',
      } satisfies ApiError);
    }
    return this.users.changeRole(request.adminId, requireUserId(id), role);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string, @Req() request: AdminRequest) {
    await this.users.delete(request.adminId, requireUserId(id));
  }
}