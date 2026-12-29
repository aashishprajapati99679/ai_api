import { Transform, type TransformFnParams } from 'class-transformer';
import {
  ArrayNotEmpty, ArrayUnique, IsArray, IsBoolean, IsDateString, IsEmail, IsIn, IsInt, IsNotEmpty,
  IsNumber, IsString, IsTimeZone, Matches, Max, MaxLength, Min, ValidateIf,
} from 'class-validator';

export const DEPARTMENTS = ['Technical', 'HR', 'Management'];
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const INTERVIEW_TYPES = ['Technical', 'HR', 'System Design'];
export const RECOMMENDATIONS = ['Strong Hire', 'Hire', 'No Hire'];

const trim = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
/** POST needs every field; PATCH checks only the fields that were sent. */
const Field = () => ValidateIf((dto: object, value) => value !== undefined || dto.constructor === CreateInterviewerDto);

export class UpdateInterviewerDto {
  // these four are saved on the user account
  @Field() @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(50) firstName?: string;
  @Field() @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(50) lastName?: string;
  @Field() @Transform(lower) @IsEmail() @MaxLength(100) email?: string;
  @Field() @Matches(/^\d{10}$/, { message: 'phoneNumber must be 10 digits' }) phoneNumber?: string;

  @Field() @IsIn(DEPARTMENTS) department?: string;
  @Field() @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(100) jobTitle?: string;
  @Field() @IsNumber() @Min(0) @Max(60) experience?: number;
  @Field() @IsArray() @ArrayNotEmpty() @IsString({ each: true }) @MaxLength(50, { each: true }) expertise?: string[];
  @Field() @IsArray() @IsString({ each: true }) @MaxLength(50, { each: true }) skills?: string[];
  @Field() @IsString() @MaxLength(2000) bio?: string;
  @Field() @IsArray() @ArrayNotEmpty() @ArrayUnique() @IsIn(DAYS, { each: true }) availableDays?: string[];
  @Field() @IsArray() @ArrayNotEmpty() @ArrayUnique()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/, { each: true }) timeSlots?: string[];
  @Field() @IsInt() @Min(1) @Max(20) maxPerDay?: number;
  @Field() @IsTimeZone() timeZone?: string;
  @Field() @IsBoolean() isActive?: boolean;
}

export class CreateInterviewerDto extends UpdateInterviewerDto {
  @IsInt() userId: number;
}

export class AssignInterviewDto {
  @IsInt() applicationId: number;
  @IsArray() @ArrayNotEmpty() @ArrayUnique() @IsInt({ each: true }) interviewerIds: number[];
  @IsDateString() scheduledAt: string;
  @IsIn(INTERVIEW_TYPES) type: string;
  @ValidateIf((_, value) => value !== undefined) @IsString() @MaxLength(2000) instructions?: string;
}

export class EvaluationDto {
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsIn(RECOMMENDATIONS) recommendation: string;
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(3000) feedback: string;
}
