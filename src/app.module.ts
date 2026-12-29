import { AuthenticationModule } from '@nestjs/authentication';
import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import configuration from './config/configuration.js';
import { ConfigModule } from '@nestjs/config';
import { pgConfig } from './config/postgress_db.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './modules/auth/auth.module.js';
import { HiringManagementModule } from './modules/hiringManagement/hiring-management.module.js';
import { PermissionsModule } from './modules/permissions/permissions.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { RedisModule } from './redis/redis.module.js';


export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal : true,
      envFilePath : '.env',
      load : [configuration]
    }),
    TypeOrmModule.forRoot(pgConfig),
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'ai_api',
    }),
    RedisModule,
    AuthenticationModule.forRoot({}), // global guard: every route needs a token unless @Public()
    AuthModule,
    UsersModule,
    PermissionsModule,
    HiringManagementModule,
  ],
  controllers: [AppController], 
  providers: [AppService],
})
export class AppModule {}
