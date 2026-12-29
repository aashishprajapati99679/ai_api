import { NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service.js';

describe('UsersService raw queries', () => {
  const setup = (answer: unknown) => {
    const query = vi.fn().mockResolvedValue(answer);
    const service = new UsersService({ query } as never, {} as never, {} as never, {} as never, {} as never, {} as never);
    return { query, service };
  };

  it('binds values and writes only known columns', async () => {
    const { query, service } = setup([[], 1]);

    await service.updateUserById(5, { firstName: 'A', cgpa: null, password: 'x' } as never, 1);

    expect(query).toHaveBeenCalledWith('UPDATE "user" SET "firstName" = $1, "cgpa" = $2 WHERE id = $3', ['A', null, 5]);
  });

  it('reports a missing user on update and delete', async () => {
    const { service } = setup([[], 0]);

    await expect(service.updateUserById(5, { firstName: 'A' }, 1)).rejects.toThrow(NotFoundException);
    await expect(service.deleteUserById(5, 1)).rejects.toThrow(NotFoundException);
  });
});
