import { ForbiddenException } from '@nestjs/common';

export function assertAdmin(role: string) {
  if (role !== 'admin') {
    throw new ForbiddenException('Only an admin can do this');
  }
}
