import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PermissionsService } from './permissions.service.js';
import { USER_TYPE_IDS, roleNameOf, userTypeIdOf } from './user-types.js';

describe('permissions', () => {
  const setup = (answer: unknown) => {
    const query = vi.fn().mockResolvedValue(answer);
    return { query, service: new PermissionsService({ query } as never) };
  };

  it('decides the role from the userType id', () => {
    expect(userTypeIdOf({ role: 'admin' })).toBe(USER_TYPE_IDS.admin);
    expect(roleNameOf(userTypeIdOf({ userTypeId: USER_TYPE_IDS.user, role: 'admin' }))).toBe('user');
  });

  it('allows only the saved routes', async () => {
    const { service } = setup([{ routeLink: '["/system-admin/setting"]' }]);

    await expect(service.assertRoute(USER_TYPE_IDS.user, '/system-admin/setting')).resolves.toBeUndefined();
    await expect(service.assertRoute(USER_TYPE_IDS.user, '/dashboard')).rejects.toThrow(ForbiddenException);
  });

  it('never edits the Admin routes', async () => {
    const { query, service } = setup([[], 1]);

    await expect(service.saveRoutes(USER_TYPE_IDS.admin, [])).rejects.toThrow(BadRequestException);
    expect(query).not.toHaveBeenCalled();
  });
});
