import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { Redis } from 'ioredis';
import { DataSource } from 'typeorm';
import { CloudinaryService } from '../../cloudinary/cloudinary.service.js';
import { REDIS_CLIENT } from '../../redis/redis.config.js';
import { RedisSmsService } from '../../redis/redis_sms.service.js';
import { USER_TYPE_IDS, type RoleName } from '../permissions/user-types.js';
import { UserRigestration } from './entities/user.register.entities.js';
import type { ChangePasswordDto, ForgotPasswordDto, ResetPasswordDto, VerifyResetOtpDto } from './userdto/password-reset.dto.js';
import type { UserRegistationDto, VerifyOtpDto } from './userdto/user.registation.dto.js';
import type { UpdateUserDto } from './userdto/update-user.dto.js';
import type { UserLoginDto } from './userdto/UserLoginDto.js';

const OTP_TTL = 600;
const RESEND_AFTER = 60;
const MAX_ATTEMPTS = 5;
const ACCESS_TOKEN_TTL = 30 * 60;
const REFRESH_TOKEN_TTL = 7 * 24 * 60 * 60;
const DUMMY_HASH = bcrypt.hashSync('no-such-user', 10);

// the only columns updateUserById may write: names go into the SQL text, values never do
const EDITABLE_COLUMNS = [
  'role', 'jobRole', 'jobId', 'firstName', 'lastName', 'email', 'phoneNumber', 'dateOfBirth', 'gender',
  'currentLocation', 'profilePhoto', 'currentJobTitle', 'currentCompany', 'totalExperience', 'employmentStatus',
  'expectedSalary', 'noticePeriod', 'linkedInUrl', 'githubUrl', 'portfolioUrl', 'highestQualification',
  'collegeName', 'degree', 'specialization', 'graduationYear', 'percentage', 'cgpa', 'technicalSkills',
  'programmingLanguages', 'frameworksAndTechnologies', 'softSkills', 'workExperienceDescription',
  'projectsDescription', 'certifications', 'coverLetterUrl', 'certificateUrls', 'experienceLetterUrl',
  'reasonForJoining', 'suitabilityDescription', 'willingToRelocate', 'willingToWorkRemotely',
  'interviewAvailability', 'referralSource', 'informationAccurate', 'privacyPolicyAccepted',
] as const;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// what waits in Redis until the OTP is verified
type PendingUser = Omit<UserRegistationDto, 'interviewAvailability'> & {
  interviewAvailability: Date | string;
  resumePublicId: string;
  otpHash: string;
};

@Injectable()
export class UsersService {
  constructor(
    private readonly dataSource: DataSource,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly smsService: RedisSmsService,
    private readonly cloudinary: CloudinaryService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Step 1: validate, upload the resume, hold the data in Redis and send the OTP. */
  async registerUser(dto: UserRegistationDto, resume: Express.Multer.File | undefined) {
    const { email, phoneNumber, password } = dto;

    if (!resume) {
      throw new BadRequestException('Resume PDF is required');
    }
    // the client chooses the mimetype, so check the file signature as well
    if (resume.buffer.subarray(0, 5).toString() !== '%PDF-') {
      throw new BadRequestException('Resume must be a PDF file');
    }

    await this.assertNotRegistered(email, phoneNumber);

    const cooldownKey = `otp:cooldown:${phoneNumber}`;
    const cooldown = await this.redis.set(cooldownKey, '1', 'EX', RESEND_AFTER, 'NX');
    if (!cooldown) {
      throw new HttpException(
        `Too many requests, please wait ${RESEND_AFTER} seconds`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const redisKey = `otp:register:${phoneNumber}`;
    let uploadedId: string | undefined;
    try {
      const previous = await this.redis.get(redisKey);
      const uploaded = await this.cloudinary.uploadPdf(resume.buffer);
      uploadedId = uploaded.public_id;

      const otp = this.smsService.generateOtp();
      const pending: PendingUser = {
        ...dto,
        password: await bcrypt.hash(password, 10),
        resumePublicId: uploaded.public_id,
        otpHash: this.smsService.hashOtp(phoneNumber, otp),
      };
      await this.redis.set(redisKey, JSON.stringify(pending), 'EX', OTP_TTL);
      await this.redis.del(`otp:attempts:${phoneNumber}`);

      if (!(await this.smsService.sendOtp(phoneNumber, otp))) {
        throw new BadGatewayException('Unable to send OTP. Please try again.');
      }

      // a resend replaces the earlier upload
      if (previous) {
        await this.cloudinary.deletePdf((JSON.parse(previous) as PendingUser).resumePublicId);
      }

      return {
        success: true,
        message: 'OTP sent successfully',
        expiresIn: OTP_TTL,
        resendAfter: RESEND_AFTER,
      };
    } catch (error) {
      await this.redis.del(redisKey, cooldownKey);
      if (uploadedId) {
        await this.cloudinary.deletePdf(uploadedId);
      }
      throw error;
    }
  }

  async verifyRegistration({ phoneNumber, otp }: VerifyOtpDto) {
    const redisKey = `otp:register:${phoneNumber}`;
    const attemptsKey = `otp:attempts:${phoneNumber}`;

    const stored = await this.redis.get(redisKey);
    if (!stored) {
      throw new BadRequestException('OTP expired. Please register again.');
    }

    const attempts = await this.redis.incr(attemptsKey);
    if (attempts === 1) {
      await this.redis.expire(attemptsKey, OTP_TTL);
    }
    if (attempts > MAX_ATTEMPTS) {
      throw new HttpException(
        'Too many wrong attempts. Please request a new OTP.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const { otpHash, ...user } = JSON.parse(stored) as PendingUser;
    if (!this.smsService.isOtpValid(phoneNumber, otp, otpHash)) {
      throw new BadRequestException('Invalid OTP');
    }

    // only one of two concurrent requests gets to use the OTP
    if (!(await this.redis.del(redisKey))) {
      throw new BadRequestException('OTP already used');
    }
    await this.redis.del(attemptsKey);

    try {
      const result = await this.dataSource.getRepository(UserRigestration).insert({
        ...user,
        interviewAvailability: new Date(user.interviewAvailability),
      });
      return {
        success: true,
        message: 'Registration successful',
        user: {
          id: result.identifiers[0].id as number,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phoneNumber: user.phoneNumber,
        },
      };
    } catch (error) {
      // 23505 = Postgres unique violation
      if ((error as { driverError?: { code?: string } }).driverError?.code === '23505') {
        await this.cloudinary.deletePdf(user.resumePublicId);
        throw new ConflictException('Email or phone number already registered');
      }
      // database trouble: keep the pending registration so the user can retry
      await this.redis.set(redisKey, stored, 'EX', OTP_TTL);
      throw error;
    }
  }
  
    private async assertNotRegistered(email: string, phoneNumber: string) {
      const existing: Array<{ email: string; phoneNumber: string }> = await this.dataSource.query(
        `SELECT email, "phoneNumber" FROM "user" WHERE email = $1 OR "phoneNumber" = $2`,
        [email, phoneNumber],
      );
      if (existing.some((user) => user.email === email)) {
        throw new ConflictException('Email already registered');
      }
      if (existing.some((user) => user.phoneNumber === phoneNumber)) {
        throw new ConflictException('Phone number already registered');
      }
    }

  /** Forgot password, step 1: send an OTP if the email and phone number belong to one account. */
  async forgotPassword({ email, phoneNumber }: ForgotPasswordDto) {
    const cooldown = await this.redis.set(`reset:cooldown:${phoneNumber}`, '1', 'EX', RESEND_AFTER, 'NX');
    if (!cooldown) {
      throw new HttpException(
        `Too many requests, please wait ${RESEND_AFTER} seconds`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.dataSource
      .getRepository(UserRigestration)
      .findOne({ where: { email, phoneNumber }, select: { id: true } });

    if (user) {
      const otp = this.smsService.generateOtp();
      const pending = { userId: user.id, otpHash: this.smsService.hashOtp(`reset:${email}`, otp) };
      await this.redis.set(`reset:otp:${email}`, JSON.stringify(pending), 'EX', OTP_TTL);
      // not awaited, so response time doesn't reveal whether the account exists; failures are logged
      void this.smsService.sendOtp(phoneNumber, otp);
    }

    // same answer either way
    return { success: true, message: 'If the details match an account, an OTP has been sent' };
  }

  /** Step 2: exchange the OTP for a short-lived, single-use reset token. */
  async verifyResetOtp({ email, otp }: VerifyResetOtpDto) {
    const otpKey = `reset:otp:${email}`;
    // not cleared by a resend, so asking for new OTPs doesn't buy more guesses
    const attemptsKey = `reset:attempts:${email}`;

    const attempts = await this.redis.incr(attemptsKey);
    if (attempts === 1) {
      await this.redis.expire(attemptsKey, OTP_TTL);
    }
    if (attempts > MAX_ATTEMPTS) {
      throw new HttpException('Too many wrong attempts. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const stored = await this.redis.get(otpKey);
    const pending = stored ? (JSON.parse(stored) as { userId: number; otpHash: string }) : null;
    if (!pending || !this.smsService.isOtpValid(`reset:${email}`, otp, pending.otpHash)) {
      throw new BadRequestException('Invalid or expired OTP');
    }
    if (!(await this.redis.del(otpKey))) {
      throw new BadRequestException('OTP already used');
    }
    await this.redis.del(attemptsKey);

    const resetToken = randomBytes(32).toString('hex');
    await this.redis.set(`reset:token:${hashToken(resetToken)}`, String(pending.userId), 'EX', OTP_TTL);
    return { success: true, message: 'OTP verified', resetToken };
  }

  /** Step 3: set the new password and sign the user out everywhere. */
  async resetPassword({ resetToken, newPassword }: ResetPasswordDto) {
    const userId = await this.redis.getdel(`reset:token:${hashToken(resetToken)}`);
    if (!userId) {
      throw new BadRequestException('Reset session expired. Please request a new OTP.');
    }

    await this.dataSource.getRepository(UserRigestration).update(Number(userId), {
      password: await bcrypt.hash(newPassword, 10),
      accessTokenHash: null,
      refreshTokenHash: null,
    });
    return { success: true, message: 'Password updated. Please sign in.' };
  }

  /** Signed-in user changes their own password; every token issued so far stops working. */
  async changePassword(userId: number, { currentPassword, newPassword }: ChangePasswordDto) {
    // a stolen access token must not be usable to guess the current password
    const attemptsKey = `password:change:attempts:${userId}`;
    const attempts = await this.redis.incr(attemptsKey);
    if (attempts === 1) {
      await this.redis.expire(attemptsKey, OTP_TTL);
    }
    if (attempts > MAX_ATTEMPTS) {
      throw new HttpException('Too many attempts. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const repository = this.dataSource.getRepository(UserRigestration);
    const user = await repository.findOne({ where: { id: userId }, select: { id: true, password: true } });
    // 400, not 401: the browser treats a 401 as an expired session and signs the user out
    if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (currentPassword === newPassword) {
      throw new BadRequestException('New password must be different from the current one');
    }

    await repository.update(userId, {
      password: await bcrypt.hash(newPassword, 10),
      accessTokenHash: null,
      refreshTokenHash: null,
    });
    await this.redis.del(attemptsKey);
    return { success: true, message: 'Password changed. Please sign in again.' };
  }

  /** Forgets the saved tokens, so the current access token stops working at once. */
  async logout(userId: number) {
    await this.dataSource
      .getRepository(UserRigestration)
      .update(userId, { accessTokenHash: null, refreshTokenHash: null });
    return { success: true, message: 'Logged out' };
  }

  async userLogin({ email, password }: UserLoginDto) {
    const repository = this.dataSource.getRepository(UserRigestration);
    const user = await repository.findOne({
      where: { email },
      // password is select: false, so it has to be asked for
      select: { id: true, firstName: true, lastName: true, email: true, role: true, password: true },
    });

    // compare even for an unknown email, so response time doesn't reveal who is registered
    const passwordMatches = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.config.getOrThrow<string>('jwt.accessSecret'),
      expiresIn: ACCESS_TOKEN_TTL,
    });
    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id },
      {
        secret: this.config.getOrThrow<string>('jwt.refreshSecret'),
        expiresIn: REFRESH_TOKEN_TTL,
      },
    );

    // only hashes are stored: a leaked database doesn't hand out usable tokens
    await repository.update(user.id, {
      accessTokenHash: hashToken(accessToken),
      refreshTokenHash: hashToken(refreshToken),
    });

    return {
      success: true,
      message: 'Login successful',
      accessToken,
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
      },
    };
  }

  /** Lists every user who has the given role, newest first. Never returns passwords or token hashes. */
  async getUsersByRole(role: string) {
    const users = await this.dataSource.query(
      `SELECT id, "firstName", "lastName", email, "phoneNumber", role, "jobRole",
              "currentLocation", "totalExperience", "createdAt"
         FROM "user"
        WHERE role = $1
        ORDER BY "createdAt" DESC`,
      [role],
    );
    return { success: true, role, count: users.length, users };
  }

  /** One user's details. Columns are listed so the password and token hashes are never read. */
  async getUserById(id: number) {
    // dateOfBirth as text: a JS Date would move it to the previous day east of UTC
    const columns = EDITABLE_COLUMNS.map((name) =>
      name === 'dateOfBirth' ? `"${name}"::text AS "${name}"` : `"${name}"`,
    ).join(', ');
    const [user] = await this.dataSource.query(
      `SELECT id, "createdAt", ${columns} FROM "user" WHERE id = $1`,
      [id],
    );
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return { success: true, user };
  }

  /** Permanently removes a user and their stored resume. */
  async deleteUserById(id: number, adminId: number) {
    if (id === adminId) {
      throw new BadRequestException('You cannot delete your own account');
    }
    // for DELETE and UPDATE, TypeORM answers [rows, affectedCount]
    const [rows] = await this.dataSource.query(
      `DELETE FROM "user" WHERE id = $1 RETURNING "resumePublicId"`,
      [id],
    );
    if (!rows.length) {
      throw new NotFoundException('User not found');
    }
    await this.cloudinary.deletePdf(rows[0].resumePublicId);
    return { success: true, message: 'User deleted successfully' };
  }

  async updateUserById(id: number, changes: UpdateUserDto, adminId: number) {
    if (id === adminId && changes.role !== undefined && changes.role !== 'admin') {
      throw new BadRequestException('You cannot remove your own admin role');
    }
    const columns = EDITABLE_COLUMNS.filter((name) => changes[name] !== undefined);
    if (!columns.length) {
      throw new BadRequestException('Nothing to update');
    }
    const names: string[] = [...columns];
    const values: unknown[] = columns.map((name) => changes[name]);
    if (changes.role !== undefined) {
      names.push('userTypeId');
      values.push(USER_TYPE_IDS[changes.role as RoleName]);
    }
    const assignments = names.map((name, index) => `"${name}" = $${index + 1}`).join(', ');

    try {
      const [, affected] = await this.dataSource.query(
        `UPDATE "user" SET ${assignments} WHERE id = $${names.length + 1}`,
        [...values, id],
      );
      if (!affected) {
        throw new NotFoundException('User not found');
      }
    } catch (error) {
      // 23505 = Postgres unique violation
      if ((error as { driverError?: { code?: string } }).driverError?.code === '23505') {
        throw new ConflictException('Email or phone number already registered');
      }
      throw error;
    }
    return { success: true, message: 'User updated successfully' };
  }



  
}
