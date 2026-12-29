import { Column, CreateDateColumn, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { UserRigestration } from '../../users/entities/user.register.entities.js';

/** Interview profile of an existing user account. Name, email, phone and photo stay on the user. */
@Entity('interviewer')
export class Interviewer {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int', unique: true })
  userId: number;

  @OneToOne(() => UserRigestration, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: Relation<UserRigestration>;

  @Column({ type: 'varchar', length: 20 })
  department: string;

  @Column({ type: 'varchar', length: 100 })
  jobTitle: string;

  @Column({ type: 'double precision' })
  experience: number;

  @Column({ type: 'text', array: true })
  expertise: string[];

  @Column({ type: 'text', array: true })
  skills: string[];

  @Column({ type: 'text', default: '' })
  bio: string;

  @Column({ type: 'text', array: true })
  availableDays: string[];

  @Column({ type: 'text', array: true })
  timeSlots: string[];

  @Column({ type: 'int' })
  maxPerDay: number;

  @Column({ type: 'varchar', length: 60 })
  timeZone: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  // kept after deletion, so past interviews and evaluations survive
  @Column({ type: 'boolean', default: false })
  isDeleted: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
