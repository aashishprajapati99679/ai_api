import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { UserRigestration } from '../../users/entities/user.register.entities.js';

/** A person being considered for jobs. No login or role comes with it; "userId" links a registered account. */
@Entity('candidate')
export class Candidate {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'int', nullable: true, unique: true }) userId?: number | null;

  @ManyToOne(() => UserRigestration, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'userId' })
  user?: Relation<UserRigestration>;

  @Column({ type: 'varchar', length: 101 }) fullName: string;
  @Column({ type: 'varchar', length: 100, unique: true }) email: string;
  @Column({ type: 'varchar', length: 15 }) phoneNumber: string;
  @Column({ type: 'text', nullable: true }) photoUrl?: string | null;
  @Column({ type: 'text', default: '' }) address: string;
  @Column({ type: 'varchar', length: 100, default: '' }) currentJobTitle: string;
  @Column({ type: 'varchar', length: 100, default: '' }) currentCompany: string;
  @Column({ type: 'double precision', default: 0 }) experience: number;
  @Column({ type: 'text', array: true, default: '{}' }) skills: string[];
  @Column({ type: 'text', default: '' }) education: string;
  @Column({ type: 'text', default: '' }) certifications: string;
  @Column({ type: 'text', default: '' }) linkedInUrl: string;
  @Column({ type: 'text', default: '' }) githubUrl: string;
  @Column({ type: 'text', default: '' }) portfolioUrl: string;
  @Column({ type: 'varchar', length: 255, nullable: true }) resumePublicId?: string | null;
  @Column({ type: 'boolean', default: false }) isDeleted: boolean;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
