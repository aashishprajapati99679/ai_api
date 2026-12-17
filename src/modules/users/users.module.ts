import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CloudinaryModule } from '../../cloudinary/cloudinary.module.js';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';

@Module({
  imports: [CloudinaryModule, JwtModule.register({})],
  providers: [UsersService],
  controllers: [UsersController]
})
export class UsersModule {}
