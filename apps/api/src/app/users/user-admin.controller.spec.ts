import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AdminRequest } from '../auth/admin.guard';
import { UserAdminController } from './user-admin.controller';
import { UserAdminService } from './user-admin.service';

describe('UserAdminController', () => {
  const USER_ID = '0190c9a2-7b3e-7c1a-8d4f-123456789abc';
  const service = { list: jest.fn(), changeRole: jest.fn(), delete: jest.fn() };
  const request = { adminId: 'admin-1' } as AdminRequest;
  let controller: UserAdminController;

  beforeEach(() => {
    jest.resetAllMocks();
    controller = new UserAdminController(service as unknown as UserAdminService);
  });

  it('lists the users', async () => {
    service.list.mockResolvedValue([{ id: USER_ID }]);

    await expect(controller.list()).resolves.toEqual([{ id: USER_ID }]);
  });

  it('passes the acting admin, the user and the role to the service', async () => {
    service.changeRole.mockResolvedValue({ id: USER_ID, role: 'ADMIN' });

    await controller.changeRole(USER_ID, { role: 'ADMIN' }, request);

    expect(service.changeRole).toHaveBeenCalledWith('admin-1', USER_ID, 'ADMIN');
  });

  it('rejects an unknown role before calling the service', () => {
    expect(() => controller.changeRole(USER_ID, { role: 'ROOT' }, request)).toThrow(
      BadRequestException,
    );
    expect(() => controller.changeRole(USER_ID, undefined, request)).toThrow(BadRequestException);
    expect(service.changeRole).not.toHaveBeenCalled();
  });

  it('answers 404 if the id is not a UUID', async () => {
    expect(() => controller.changeRole('nope', { role: 'ADMIN' }, request)).toThrow(
      NotFoundException,
    );
    await expect(controller.remove('nope', request)).rejects.toBeInstanceOf(NotFoundException);
    expect(service.changeRole).not.toHaveBeenCalled();
    expect(service.delete).not.toHaveBeenCalled();
  });

  it('deletes a user on behalf of the acting admin', async () => {
    service.delete.mockResolvedValue(undefined);

    await controller.remove(USER_ID, request);

    expect(service.delete).toHaveBeenCalledWith('admin-1', USER_ID);
  });
});