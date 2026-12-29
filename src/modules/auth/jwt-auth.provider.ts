import {
  AuthenticationError,
  AuthenticationProvider,
  AuthenticationRegistry,
} from '@nestjs/authentication';
import { type ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, timingSafeEqual } from 'node:crypto';
import { DataSource } from 'typeorm';
import { roleNameOf, userTypeIdOf } from '../permissions/user-types.js';
import { UserRigestration } from '../users/entities/user.register.entities.js';

export interface AuthUser {
  id: number;
  email: string;
  role: string;
  userTypeId: string;
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
  }
}

/** Checks the Bearer access token of every route that is not @Public(). */
@Injectable()
export class JwtAuth extends AuthenticationProvider<AuthUser> {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  async authenticate(context: ExecutionContext) {
    const header = this.header(context, 'authorization');
    if (!header?.startsWith('Bearer ')) return null; // the guard answers 401
    const token = header.slice(7);

    let sub: number;
    try {
      ({ sub } = await this.jwtService.verifyAsync<{ sub: number }>(token, {
        secret: this.config.getOrThrow<string>('jwt.accessSecret'),
        algorithms: ['HS256'],
      }));
    } catch {
      throw new AuthenticationError('Invalid or expired token');
    }

    const user = await this.dataSource.getRepository(UserRigestration).findOne({
      where: { id: sub },
      select: { id: true, email: true, role: true, userTypeId: true, accessTokenHash: true },
    });

    // the token must be the one saved at the latest login
    const hash = createHash('sha256').update(token).digest('hex');
    if (
      !user?.accessTokenHash ||
      !timingSafeEqual(Buffer.from(hash), Buffer.from(user.accessTokenHash))
    ) {
      throw new AuthenticationError('Invalid or expired token');
    }

    // the role comes from the userType id
    const userTypeId = userTypeIdOf(user);
    return { user: { id: user.id, email: user.email, role: roleNameOf(userTypeId), userTypeId } };
  }

  challenge() {
    return 'Bearer';
  }
}
