import { CurrentUser } from '@nestjs/authentication';
import { Body, Controller, Get, Param, ParseIntPipe, Put } from '@nestjs/common';
import { assertAdmin } from './assert-admin.js';
import { AssignUserTypeDto, SaveRoutesDto } from './permissions.dto.js';
import { PermissionsService } from './permissions.service.js';

@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissions: PermissionsService) {}

  // any signed-in user: which pages may I open?
  @Get('me')
  async me(@CurrentUser('userTypeId') userTypeId: string) {
    return { routes: await this.permissions.routesFor(userTypeId) };
  }

  @Get('user-types')
  getUserTypes(@CurrentUser('role') role: string) {
    assertAdmin(role);
    return this.permissions.getUserTypes();
  }

  @Put('user-types/:id/routes')
  saveRoutes(@CurrentUser('role') role: string, @Param('id') id: string, @Body() dto: SaveRoutesDto) {
    assertAdmin(role);
    return this.permissions.saveRoutes(id, dto.routes);
  }

  @Get('users')
  getUsers(@CurrentUser('role') role: string) {
    assertAdmin(role);
    return this.permissions.getUsers();
  }

  @Put('users/:id/user-type')
  assignUserType(
    @CurrentUser('role') role: string,
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignUserTypeDto,
  ) {
    assertAdmin(role);
    return this.permissions.assignUserType(id, dto.userTypeId, adminId);
  }
}
