import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('job_posting')
export class JobPosting {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 150 }) title: string;
  @Column({ type: 'varchar', length: 100, default: '' }) department: string;
  @Column({ type: 'varchar', length: 100, default: '' }) designation: string;
  @Column({ type: 'varchar', length: 20, default: 'Full-time' }) employmentType: string;
  @Column({ type: 'varchar', length: 20, default: 'On-site' }) workMode: string;
  @Column({ type: 'varchar', length: 150, default: '' }) location: string;
  @Column({ type: 'int', default: 1 }) openings: number;
  @Column({ type: 'double precision', default: 0 }) minExperience: number;
  @Column({ type: 'double precision', default: 0 }) maxExperience: number;
  @Column({ type: 'double precision', nullable: true }) minSalary?: number | null;
  @Column({ type: 'double precision', nullable: true }) maxSalary?: number | null;
  @Column({ type: 'varchar', length: 3, default: 'INR' }) currency: string;
  @Column({ type: 'text', default: '' }) description: string;
  @Column({ type: 'text', default: '' }) responsibilities: string;
  @Column({ type: 'text', array: true, default: '{}' }) requiredSkills: string[];
  @Column({ type: 'text', array: true, default: '{}' }) preferredSkills: string[];
  @Column({ type: 'text', default: '' }) qualifications: string;
  @Column({ type: 'text', default: '' }) certifications: string;
  @Column({ type: 'date', nullable: true }) deadline?: string | null;
  @Column({ type: 'varchar', length: 10, default: 'Draft' }) status: string;
  @Column({ type: 'timestamptz', nullable: true }) publishedAt?: Date | null;
  @Column({ type: 'boolean', default: false }) isDeleted: boolean;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
