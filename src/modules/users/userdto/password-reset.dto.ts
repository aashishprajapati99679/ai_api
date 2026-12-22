import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const toEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class ForgotPasswordDto {
  @Transform(toEmail)
  @IsEmail()
  @MaxLength(100)
  email: string;

  @Matches(/^[0-9]{10}$/, { message: 'Phone number must contain exactly 10 digits' })
  phoneNumber: string;
}

export class VerifyResetOtpDto {
  @Transform(toEmail)
  @IsEmail()
  @MaxLength(100)
  email: string;

  @Matches(/^[0-9]{6}$/, { message: 'otp must be 6 digits' })
  otp: string;
}

export class ResetPasswordDto {
  @IsString()
  @MaxLength(100)
  resetToken: string;

  // same limits as registration
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  newPassword: string;
}

export class ChangePasswordDto {
  @IsString()
  @MaxLength(72)
  currentPassword: string;

  // same limits as registration
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  newPassword: string;
}
