import { Transform, type TransformFnParams } from 'class-transformer';
import {
  ArrayNotEmpty, IsArray, IsBoolean, IsDateString, IsEmail, IsIn, IsInt, IsNotEmpty, IsNumber,
  IsOptional, IsString, IsUrl, IsUUID, Matches, Max, MaxLength, Min, ValidateIf,
} from 'class-validator';
import { JOB_ROLES } from './user.registation.dto.js';

// Every field may be left out. ValidateIf(sent) also rejects null (NOT NULL columns);
// IsOptional accepts null, which empties an optional column.
const sent = (_: object, value: unknown) => value !== undefined;
const toEmail = ({ value }: TransformFnParams) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class UpdateUserDto {
  @ValidateIf(sent) @IsIn(['user', 'interviewer', 'admin']) role?: string;
  @IsOptional() @IsIn(JOB_ROLES) jobRole?: string | null;
  @IsOptional() @IsUUID() jobId?: string | null;

  @ValidateIf(sent) @IsString() @IsNotEmpty() @MaxLength(50) firstName?: string;
  @ValidateIf(sent) @IsString() @IsNotEmpty() @MaxLength(50) lastName?: string;
  @Transform(toEmail) @ValidateIf(sent) @IsEmail() @MaxLength(100) email?: string;
  @ValidateIf(sent) @Matches(/^\d{10}$/, { message: 'phoneNumber must be 10 digits' }) phoneNumber?: string;
  @IsOptional() @IsDateString() dateOfBirth?: string | null;
  @IsOptional() @IsIn(['Male', 'Female', 'Other', 'Prefer not to say']) gender?: string | null;
  @ValidateIf(sent) @IsString() @IsNotEmpty() @MaxLength(150) currentLocation?: string;
  @IsOptional() @IsUrl() profilePhoto?: string | null;

  @IsOptional() @IsString() @MaxLength(100) currentJobTitle?: string | null;
  @IsOptional() @IsString() @MaxLength(100) currentCompany?: string | null;
  @ValidateIf(sent) @IsNumber() @Min(0) totalExperience?: number;
  @IsOptional() @IsIn(['Fresher', 'Employed', 'Unemployed', 'Self-employed', 'Student', 'Other'])
  employmentStatus?: string | null;
  @IsOptional() @IsNumber() @Min(0) expectedSalary?: number | null;
  @IsOptional() @IsString() @MaxLength(50) noticePeriod?: string | null;
  @IsOptional() @IsUrl() linkedInUrl?: string | null;
  @IsOptional() @IsUrl() githubUrl?: string | null;
  @IsOptional() @IsUrl() portfolioUrl?: string | null;

  @ValidateIf(sent) @IsString() @IsNotEmpty() @MaxLength(100) highestQualification?: string;
  @ValidateIf(sent) @IsString() @IsNotEmpty() @MaxLength(150) collegeName?: string;
  @ValidateIf(sent) @IsString() @IsNotEmpty() @MaxLength(100) degree?: string;
  @IsOptional() @IsString() @MaxLength(100) specialization?: string | null;
  @ValidateIf(sent) @IsInt() @Min(1950) @Max(2100) graduationYear?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) percentage?: number | null;
  @IsOptional() @IsNumber() @Min(0) @Max(10) cgpa?: number | null;

  @ValidateIf(sent) @IsArray() @ArrayNotEmpty() @IsString({ each: true }) @MaxLength(100, { each: true })
  technicalSkills?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) programmingLanguages?: string[] | null;
  @IsOptional() @IsArray() @IsString({ each: true }) frameworksAndTechnologies?: string[] | null;
  @IsOptional() @IsArray() @IsString({ each: true }) softSkills?: string[] | null;
  @IsOptional() @IsString() @MaxLength(3000) workExperienceDescription?: string | null;
  @IsOptional() @IsString() @MaxLength(3000) projectsDescription?: string | null;
  @IsOptional() @IsArray() @IsString({ each: true }) certifications?: string[] | null;

  @IsOptional() @IsUrl() coverLetterUrl?: string | null;
  @IsOptional() @IsArray() @IsUrl({}, { each: true }) certificateUrls?: string[] | null;
  @IsOptional() @IsUrl() experienceLetterUrl?: string | null;

  @ValidateIf(sent) @IsString() @IsNotEmpty() @MaxLength(2000) reasonForJoining?: string;
  @ValidateIf(sent) @IsString() @IsNotEmpty() @MaxLength(2000) suitabilityDescription?: string;
  @IsOptional() @IsBoolean() willingToRelocate?: boolean | null;
  @IsOptional() @IsBoolean() willingToWorkRemotely?: boolean | null;
  @ValidateIf(sent) @IsDateString() interviewAvailability?: string;
  @IsOptional() @IsString() @MaxLength(100) referralSource?: string | null;

  @ValidateIf(sent) @IsBoolean() informationAccurate?: boolean;
  @ValidateIf(sent) @IsBoolean() privacyPolicyAccepted?: boolean;
}
