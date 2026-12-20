import { isUserRole } from './admin-user';

describe('isUserRole', () => {
  it('accepts the two roles', () => {
    expect(isUserRole('USER')).toBe(true);
    expect(isUserRole('ADMIN')).toBe(true);
  });

  it('rejects everything else', () => {
    expect(isUserRole('admin')).toBe(false);
    expect(isUserRole('ROOT')).toBe(false);
    expect(isUserRole(undefined)).toBe(false);
    expect(isUserRole(1)).toBe(false);
  });
});