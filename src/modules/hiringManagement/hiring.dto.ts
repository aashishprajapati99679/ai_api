import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsArray, IsDateString, IsEmail, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, IsUrl, Matches, Max,
  MaxLength, Min, ValidateIf,
} from 'class-validator';
import { APPLICATION_STATUSES, type ApplicationStatus } from './workflow.js';

export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];
export const WORK_MODES = ['On-site', 'Remote', 'Hybrid'];
export const JOB_STATUSES = ['Draft', 'Published', 'Closed'];

const trim = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
// left out: unchanged. null is refused, as these columns are NOT NULL
const Sent = () => ValidateIf((_, value) => value !== undefined);

/** A draft only needs a title; the service checks the rest before publishing. */
export class JobPostingDto {
  @Sent() @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(150) title?: string;
  @Sent() @IsString() @MaxLength(100) department?: string;
  @Sent() @IsString() @MaxLength(100) designation?: string;
  @Sent() @IsIn(EMPLOYMENT_TYPES) employmentType?: string;
  @Sent() @IsIn(WORK_MODES) workMode?: string;
  @Sent() @IsString() @MaxLength(150) location?: string;
  @Sent() @IsInt() @Min(1) @Max(1000) openings?: number;
  @Sent() @IsNumber() @Min(0) @Max(60) minExperience?: number;
  @Sent() @IsNumber() @Min(0) @Max(60) maxExperience?: number;
  @IsOptional() @IsNumber() @Min(0) minSalary?: number | null;
  @IsOptional() @IsNumber() @Min(0) maxSalary?: number | null;
  @Sent() @Matches(/^[A-Z]{3}$/, { message: 'currency must be a 3-letter code' }) currency?: string;
  @Sent() @IsString() @MaxLength(5000) description?: string;
  @Sent() @IsString() @MaxLength(5000) responsibilities?: string;
  @Sent() @IsArray() @IsString({ each: true }) requiredSkills?: string[];
  @Sent() @IsArray() @IsString({ each: true }) preferredSkills?: string[];
  @Sent() @IsString() @MaxLength(2000) qualifications?: string;
  @Sent() @IsString() @MaxLength(2000) certifications?: string;
  @IsOptional() @IsDateString() deadline?: string | null;
  @Sent() @IsIn(JOB_STATUSES) status?: string;
}

/** Name, email and phone are checked by the service when adding. */
export class CandidateDto {
  @Sent() @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(101) fullName?: string;
  @Sent() @Transform(lower) @IsEmail() @MaxLength(100) email?: string;
  @Sent() @Matches(/^\+?\d{10,14}$/, { message: 'phoneNumber must be 10 to 14 digits' }) phoneNumber?: string;
  @Sent() @IsString() @MaxLength(500) address?: string;
  @Sent() @IsString() @MaxLength(100) currentJobTitle?: string;
  @Sent() @IsString() @MaxLength(100) currentCompany?: string;
  @Sent() @IsNumber() @Min(0) @Max(60) experience?: number;
  @Sent() @IsArray() @IsString({ each: true }) skills?: string[];
  @Sent() @IsString() @MaxLength(2000) education?: string;
  @Sent() @IsString() @MaxLength(2000) certifications?: string;
  @ValidateIf((_, value) => !!value) @IsUrl() linkedInUrl?: string;
  @ValidateIf((_, value) => !!value) @IsUrl() githubUrl?: string;
  @ValidateIf((_, value) => !!value) @IsUrl() portfolioUrl?: string;
}

export class CreateApplicationDto {
  @IsInt() candidateId: number;
  @IsInt() jobPostingId: number;
}

export class UpdateApplicationDto {
  @Sent() @IsIn(APPLICATION_STATUSES) status?: ApplicationStatus;
  /** Recorded with a status change. */
  @Sent() @IsString() @MaxLength(1000) note?: string;
  /** Internal notes kept on the application. */
  @Sent() @IsString() @MaxLength(3000) remarks?: string;
}
