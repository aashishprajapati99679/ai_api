import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { assertAdmin } from './assert-admin.js';

/** Runs after the global token check, which puts the user on the request. */
export class AdminOnly implements CanActivate {
  canActivate(context: ExecutionContext) {
    assertAdmin(context.switchToHttp().getRequest<{ user?: { role: string } }>().user?.role ?? '');
    return true;
  }
}
