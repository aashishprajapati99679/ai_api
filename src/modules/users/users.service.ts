import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { Redis } from 'ioredis';
import { DataSource } from 'typeorm';
import { CloudinaryService } from '../../cloudinary/cloudinary.service.js';
import { REDIS_CLIENT } from '../../redis/redis.config.js';
import { RedisSmsService } from '../../redis/redis_sms.service.js';
import { UserRigestration } from './entities/user.register.entities.js';
import type { UserRegistationDto, VerifyOtpDto } from './userdto/user.registation.dto.js';
import type { UserLoginDto } from './userdto/UserLoginDto.js';

const OTP_TTL = 600;
const RESEND_AFTER = 60;
const MAX_ATTEMPTS = 5;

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

  async userLogin(userLoginDto : UserLoginDto){
    try {
        const { email , password } = userLoginDto;
        await this.assertRegistered(email);

        
    } catch (error) {
        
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


  private async assertRegistered(email: string) {
      const existing: Array<{ email: string;}> = await this.dataSource.query(
        `SELECT email FROM "user" WHERE email = $1`,
        [email],
      );
      if (existing.length < 0) {
        throw new ConflictException('Invalid Username or Password!');
      }
      
  }
}