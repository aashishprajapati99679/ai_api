import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { UserRigestration } from '../../users/entities/user.register.entities.js';
import { Application } from './application.entity.js';
import { Interviewer } from './interviewer.entity.js';

@Entity('interview')
export class Interview {
  @PrimaryGeneratedColumn()
  id: number;

  // only set on interviews saved before applications existed
  @Column({ type: 'int', nullable: true })
  candidateId?: number | null;

  @Column({ type: 'int', nullable: true })
  applicationId?: number | null;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'applicationId' })
  application?: Relation<Application>;

  @Column({ type: 'text', default: '' })
  instructions: string;

  @ManyToOne(() => UserRigestration, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'candidateId' })
  candidate?: Relation<UserRigestration>;

  @Column({ type: 'varchar', length: 50 })
  jobRole: string;

  @Column({ type: 'varchar', length: 20 })
  type: string;

  @Column({ type: 'timestamptz' })
  scheduledAt: Date;

  @Column({ type: 'boolean', default: false })
  isCancelled: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

/** One row per interviewer on an interview, holding that interviewer's evaluation. */
@Entity('interview_panel')
export class InterviewPanel {
  @PrimaryColumn({ type: 'int' })
  interviewId: number;

  @PrimaryColumn({ type: 'int' })
  interviewerId: number;

  @ManyToOne(() => Interview, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'interviewId' })
  interview?: Relation<Interview>;

  @ManyToOne(() => Interviewer, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'interviewerId' })
  interviewer?: Relation<Interviewer>;

  @Column({ type: 'int', nullable: true })
  rating?: number | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  recommendation?: string | null;

  @Column({ type: 'text', nullable: true })
  feedback?: string | null;
}
