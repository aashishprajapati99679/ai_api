import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('user')
export class UserRigestration {

    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: 'uuid', nullable: true })
    jobId?: string;

    // nullable for users registered before this column existed
    @Column({ type: 'varchar', length: 50, nullable: true })
    jobRole?: string;

    @Column({ type: 'varchar', length: 50 })
    firstName: string;

    @Column({ type: 'varchar', length: 50 })
    lastName: string;

    @Column({ type: 'varchar', length: 100, unique: true })
    email: string;

    @Column({ type: 'varchar', length: 10, unique: true })
    phoneNumber: string;

    @Column({ type: 'varchar', length: 255, select: false })
    password: string;

    @Column({ type: 'varchar', length: 20, default: 'user' })
    role: string;

    // id of the row in the "userType" table; empty until an Admin assigns one
    @Column({ type: 'text', nullable: true })
    userTypeId?: string | null;

    @Column({ type: 'date', nullable: true })
    dateOfBirth?: string;

    @Column({ type: 'varchar', length: 20, nullable: true })
    gender?: string;

    @Column({ type: 'varchar', length: 150 })
    currentLocation: string;

    @Column({ type: 'text', nullable: true })
    profilePhoto?: string;

    @Column({ type: 'varchar', length: 100, nullable: true })
    currentJobTitle?: string;

    @Column({ type: 'varchar', length: 100, nullable: true })
    currentCompany?: string;

    @Column({ type: 'double precision' })
    totalExperience: number;

    @Column({ type: 'varchar', length: 20, nullable: true })
    employmentStatus?: string;

    @Column({ type: 'double precision', nullable: true })
    expectedSalary?: number;

    @Column({ type: 'varchar', length: 50, nullable: true })
    noticePeriod?: string;

    @Column({ type: 'text', nullable: true })
    linkedInUrl?: string;

    @Column({ type: 'text', nullable: true })
    githubUrl?: string;

    @Column({ type: 'text', nullable: true })
    portfolioUrl?: string;

    @Column({ type: 'varchar', length: 100 })
    highestQualification: string;

    @Column({ type: 'varchar', length: 150 })
    collegeName: string;

    @Column({ type: 'varchar', length: 100 })
    degree: string;

    @Column({ type: 'varchar', length: 100, nullable: true })
    specialization?: string;

    @Column({ type: 'int' })
    graduationYear: number;

    @Column({ type: 'double precision', nullable: true })
    percentage?: number;

    @Column({ type: 'double precision', nullable: true })
    cgpa?: number;

    @Column({ type: 'text', array: true })
    technicalSkills: string[];

    @Column({ type: 'text', array: true, nullable: true })
    programmingLanguages?: string[];

    @Column({ type: 'text', array: true, nullable: true })
    frameworksAndTechnologies?: string[];

    @Column({ type: 'text', array: true, nullable: true })
    softSkills?: string[];

    @Column({ type: 'text', nullable: true })
    workExperienceDescription?: string;

    @Column({ type: 'text', nullable: true })
    projectsDescription?: string;

    @Column({ type: 'text', array: true, nullable: true })
    certifications?: string[];

    @Column({ type: 'varchar', length: 255 })
    resumePublicId: string;

    @Column({ type: 'text', nullable: true })
    coverLetterUrl?: string;

    @Column({ type: 'text', array: true, nullable: true })
    certificateUrls?: string[];

    @Column({ type: 'text', nullable: true })
    experienceLetterUrl?: string;

    @Column({ type: 'text' })
    reasonForJoining: string;

    @Column({ type: 'text' })
    suitabilityDescription: string;

    @Column({ type: 'boolean', nullable: true })
    willingToRelocate?: boolean;

    @Column({ type: 'boolean', nullable: true })
    willingToWorkRemotely?: boolean;

    @Column({ type: 'timestamptz' })
    interviewAvailability: Date;

    @Column({ type: 'varchar', length: 100, nullable: true })
    referralSource?: string;

    @Column({ type: 'boolean' })
    informationAccurate: boolean;

    @Column({ type: 'boolean' })
    privacyPolicyAccepted: boolean;

    @Column({ type: 'varchar', length: 64, nullable: true, select: false })
    accessTokenHash?: string | null;

    @Column({ type: 'varchar', length: 64, nullable: true, select: false })
    refreshTokenHash?: string | null;

    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;
}
