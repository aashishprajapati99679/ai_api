import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CloudinaryModule } from '../../cloudinary/cloudinary.module.js';
import { PermissionsModule } from '../permissions/permissions.module.js';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';

@Module({
  imports: [PermissionsModule, CloudinaryModule, JwtModule.register({})],
  providers: [UsersService],
  controllers: [UsersController]
})
export class UsersModule {}
