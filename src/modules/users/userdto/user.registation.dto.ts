import {
    IsString,
    IsNotEmpty,
    IsEmail,
    IsOptional,
    IsDateString,
    IsNumber,
    IsInt,
    IsBoolean,
    IsUrl,
    IsArray,
    ArrayNotEmpty,
    MaxLength,
    MinLength,
    Min,
    Max,
    IsIn,
    IsUUID,
    Equals,
    Matches,
} from 'class-validator';
import { Transform, type TransformFnParams } from 'class-transformer';

// The request is multipart/form-data, so every value arrives as text.
// These turn that text into the type the validators expect.

/** Trims; a field left blank counts as not sent. */
const toText = ({ value }: TransformFnParams) =>
    typeof value === 'string' ? value.trim() || undefined : value;

const toEmail = ({ value }: TransformFnParams) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value;

const toNumber = ({ value }: TransformFnParams) =>
    typeof value === 'string'
        ? value.trim() === '' ? undefined : Number(value)
        : value;

const toBoolean = ({ value }: TransformFnParams) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value === '' ? undefined : value;
};

/** Accepts a repeated field, a single value or a JSON array string. */
const toArray = ({ value }: TransformFnParams) => {
    if (typeof value !== 'string') return value;
    const text = value.trim();
    if (!text) return undefined;
    if (text.startsWith('[')) {
        try {
            return JSON.parse(text) as unknown;
        } catch {
            return value; // fails @IsArray
        }
    }
    return [text];
};

// the register form in ai_web offers the same list
export const JOB_ROLES = [
    'Frontend Developer',
    'Backend Developer',
    'Full Stack Developer',
    'Angular Developer',
    'React Developer',
    'Node.js Developer',
    'Java Developer',
    'Python Developer',
    '.NET Developer',
    'PHP Developer',
    'Mobile App Developer',
    'DevOps Engineer',
    'AI/ML Developer',
    'QA / Test Engineer',
];

export class UserRegistationDto {

    // 1. Application Information

    @IsIn(JOB_ROLES)
    jobRole: string;

    @Transform(toText)
    @IsOptional()
    @IsUUID()
    jobId?: string;


    // 2. Personal Information

    @Transform(toText)
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    firstName: string;

    @Transform(toText)
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    lastName: string;

    @Transform(toEmail)
    @IsEmail()
    @MaxLength(100)
    email: string;

    @Matches(/^[0-9]{10}$/, {
        message: 'Phone number must contain exactly 10 digits',
    })
    phoneNumber: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    @MinLength(8)
    password: string;

    @Transform(toText)
    @IsOptional()
    @IsDateString()
    dateOfBirth?: string;

    @Transform(toText)
    @IsOptional()
    @IsIn(['Male', 'Female', 'Other', 'Prefer not to say'])
    gender?: string;

    @Transform(toText)
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    currentLocation: string;

    // Profile photo URL is optional
    @Transform(toText)
    @IsOptional()
    @IsUrl()
    profilePhoto?: string;


    // 3. Professional Information

    @Transform(toText)
    @IsOptional()
    @IsString()
    @MaxLength(100)
    currentJobTitle?: string;

    @Transform(toText)
    @IsOptional()
    @IsString()
    @MaxLength(100)
    currentCompany?: string;

    @Transform(toNumber)
    @IsNumber()
    @Min(0)
    totalExperience: number;

    @Transform(toText)
    @IsOptional()
    @IsIn([
        'Fresher',
        'Employed',
        'Unemployed',
        'Self-employed',
        'Student',
        'Other',
    ])
    employmentStatus?: string;

    @Transform(toNumber)
    @IsOptional()
    @IsNumber()
    @Min(0)
    expectedSalary?: number;

    @Transform(toText)
    @IsOptional()
    @IsString()
    @MaxLength(50)
    noticePeriod?: string;

    @Transform(toText)
    @IsOptional()
    @IsUrl()
    linkedInUrl?: string;

    @Transform(toText)
    @IsOptional()
    @IsUrl()
    githubUrl?: string;

    @Transform(toText)
    @IsOptional()
    @IsUrl()
    portfolioUrl?: string;


    // 4. Education Details

    @Transform(toText)
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    highestQualification: string;

    @Transform(toText)
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    collegeName: string;

    @Transform(toText)
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    degree: string;

    @Transform(toText)
    @IsOptional()
    @IsString()
    @MaxLength(100)
    specialization?: string;

    @Transform(toNumber)
    @IsInt()
    @Min(1950)
    @Max(2100)
    graduationYear: number;

    @Transform(toNumber)
    @IsOptional()
    @IsNumber()
    @Min(0)
    @Max(100)
    percentage?: number;

    // Use a separate field if storing CGPA instead of percentage.
    @Transform(toNumber)
    @IsOptional()
    @IsNumber()
    @Min(0)
    @Max(10)
    cgpa?: number;


    // 5. Skills & Experience

    @Transform(toArray)
    @IsArray()
    @ArrayNotEmpty()
    @IsString({ each: true })
    @MaxLength(100, { each: true })
    technicalSkills: string[];

    @Transform(toArray)
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    programmingLanguages?: string[];

    @Transform(toArray)
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    frameworksAndTechnologies?: string[];

    @Transform(toArray)
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    softSkills?: string[];

    @Transform(toText)
    @IsOptional()
    @IsString()
    @MaxLength(3000)
    workExperienceDescription?: string;

    @Transform(toText)
    @IsOptional()
    @IsString()
    @MaxLength(3000)
    projectsDescription?: string;

    @Transform(toArray)
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    certifications?: string[];


    // 6. Resume & Documents
    // Resume PDF is uploaded separately using Multer.

    @Transform(toText)
    @IsOptional()
    @IsUrl()
    coverLetterUrl?: string;

    @Transform(toArray)
    @IsOptional()
    @IsArray()
    @IsUrl({}, { each: true })
    certificateUrls?: string[];

    @Transform(toText)
    @IsOptional()
    @IsUrl()
    experienceLetterUrl?: string;


    // 7. Additional Information

    @Transform(toText)
    @IsString()
    @IsNotEmpty()
    @MaxLength(2000)
    reasonForJoining: string;

    @Transform(toText)
    @IsString()
    @IsNotEmpty()
    @MaxLength(2000)
    suitabilityDescription: string;

    @Transform(toBoolean)
    @IsOptional()
    @IsBoolean()
    willingToRelocate?: boolean;

    @Transform(toBoolean)
    @IsOptional()
    @IsBoolean()
    willingToWorkRemotely?: boolean;

    @IsDateString()
    interviewAvailability: string;

    @Transform(toText)
    @IsOptional()
    @IsString()
    @MaxLength(100)
    referralSource?: string;


    // 8. Declaration

    @Transform(toBoolean)
    @Equals(true, {
        message: 'You must confirm that the information is accurate',
    })
    informationAccurate: boolean;

    @Transform(toBoolean)
    @Equals(true, {
        message: 'You must accept the privacy policy',
    })
    privacyPolicyAccepted: boolean;
}

export class VerifyOtpDto {
    @Matches(/^[0-9]{10}$/, {
        message: 'Phone number must contain exactly 10 digits',
    })
    phoneNumber: string;

    @Matches(/^[0-9]{6}$/, { message: 'otp must be 6 digits' })
    otp: string;
}
