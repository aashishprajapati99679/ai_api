import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation } from 'typeorm';
import { Candidate } from './candidate.entity.js';
import { JobPosting } from './job-posting.entity.js';

@Entity('application')
@Unique(['candidateId', 'jobPostingId'])
export class Application {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'int' }) candidateId: number;
  @ManyToOne(() => Candidate, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'candidateId' }) candidate?: Relation<Candidate>;
  @Column({ type: 'int' }) jobPostingId: number;
  @ManyToOne(() => JobPosting, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'jobPostingId' }) jobPosting?: Relation<JobPosting>;
  @Column({ type: 'varchar', length: 30, default: 'APPLIED' }) status: string;
  @Column({ type: 'text', default: '' }) remarks: string;
  @CreateDateColumn({ type: 'timestamptz' }) appliedAt: Date;
}

@Entity('application_history')
export class ApplicationHistory {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'int' }) applicationId: number;
  @ManyToOne(() => Application, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'applicationId' }) application?: Relation<Application>;
  @Column({ type: 'varchar', length: 30, nullable: true }) previousStatus?: string | null;
  @Column({ type: 'varchar', length: 30 }) newStatus: string;
  @Column({ type: 'int' }) updatedById: number;
  @CreateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
  @Column({ type: 'text', default: '' }) remarks: string;
}
