import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../../cloudinary/cloudinary.module.js';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';

@Module({
  imports: [CloudinaryModule],
  providers: [UsersService],
  controllers: [UsersController]
})
export class UsersModule {}
