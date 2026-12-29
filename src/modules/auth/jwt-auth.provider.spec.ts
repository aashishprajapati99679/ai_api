import { AuthenticationModule } from '@nestjs/authentication';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { createHash } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppController } from '../../app.controller.js';
import { AppService } from '../../app.service.js';
import { UsersController } from '../users/users.controller.js';
import { UsersService } from '../users/users.service.js';
import { AuthModule } from './auth.module.js';
import { PermissionsService } from '../permissions/permissions.service.js';
import { Global, Module } from '@nestjs/common';

const secret = 'test-access-secret';
const stored: { accessTokenHash?: string } = {};

@Global()
@Module({
  providers: [
    {
      provide: DataSource,
      useValue: {
        getRepository: () => ({
          findOne: async () => ({ id: 1, email: 'a@b.com', role: 'user', ...stored }),
        }),
      },
    },
  ],
  exports: [DataSource],
})
class FakeDatabaseModule {}

describe('global token verification', () => {
  let app: INestApplication;
  let token: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ jwt: { accessSecret: secret } })],
        }),
        FakeDatabaseModule,
        AuthenticationModule.forRoot({}),
        AuthModule,
      ],
      controllers: [AppController, UsersController],
      providers: [
        AppService,
        { provide: PermissionsService, useValue: {} },
        {
          provide: UsersService,
          useValue: {
            registerUser: () => ({}),
            verifyRegistration: () => ({}),
            userLogin: () => ({}),
            forgotPassword: () => ({}),
            verifyResetOtp: () => ({}),
            resetPassword: () => ({}),
            changePassword: () => ({}),
            logout: () => ({}),
          },
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    token = await new JwtService().signAsync({ sub: 1 }, { secret, expiresIn: '1m' });
  });

  afterAll(() => app.close());

  const get = (bearer?: string) => {
    const call = request(app.getHttpServer()).get('/');
    return bearer ? call.set('Authorization', `Bearer ${bearer}`) : call;
  };

  it.each([
    '/auth/register',
    '/auth/register/verify',
    '/auth/login',
    '/auth/forgot-password',
    '/auth/verify-reset-otp',
    '/auth/reset-password',
  ])('%s is public', async (path) => {
    const response = await request(app.getHttpServer()).post(path);
    expect(response.status).not.toBe(401);
  });

  it.each(['/auth/change-password', '/auth/logout'])('%s needs a token', async (path) => {
    await request(app.getHttpServer()).post(path).expect(401);
    await request(app.getHttpServer()).post(path).set('Authorization', 'Bearer forged').expect(401);
  });

  it('rejects a missing or forged token', async () => {
    await get().expect(401);
    await get('not-a-token').expect(401);
  });

  it('accepts only the token saved on the user', async () => {
    await get(token).expect(401);
    stored.accessTokenHash = createHash('sha256').update(token).digest('hex');
    await get(token).expect(200);
  });
});
