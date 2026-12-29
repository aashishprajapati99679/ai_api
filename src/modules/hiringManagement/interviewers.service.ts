import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { CloudinaryService } from '../../cloudinary/cloudinary.service.js';
import { USER_TYPE_IDS } from '../permissions/user-types.js';
import { inTimeZone, unavailableReason } from './availability.js';
import { setStatus } from './history.js';
import { SCHEDULABLE } from './workflow.js';
import type { AssignInterviewDto, CreateInterviewerDto, EvaluationDto, UpdateInterviewerDto } from './interviewer.dto.js';

// only these names ever go into SQL text
const PROFILE_COLUMNS = [
  'department', 'jobTitle', 'experience', 'expertise', 'skills', 'bio',
  'availableDays', 'timeSlots', 'maxPerDay', 'timeZone', 'isActive',
] as const;
const ACCOUNT_COLUMNS = ['firstName', 'lastName', 'email', 'phoneNumber'] as const;

const SELECT_INTERVIEWERS = `
  SELECT i.id, i."userId", u."firstName", u."lastName", u.email, u."phoneNumber", u."profilePhoto",
         ${PROFILE_COLUMNS.map((name) => `i."${name}"`).join(', ')}
    FROM interviewer i
    JOIN "user" u ON u.id = i."userId"
   WHERE i."isDeleted" = false`;

interface InterviewerRow {
  id: number;
  userId: number;
  firstName: string;
  lastName: string;
  isActive: boolean;
  availableDays: string[];
  timeSlots: string[];
  maxPerDay: number;
  timeZone: string;
}

@Injectable()
export class InterviewersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async list() {
    const rows: InterviewerRow[] = await this.dataSource.query(`${SELECT_INTERVIEWERS} ORDER BY u."firstName", u."lastName"`);
    const bookings = await this.bookings(rows.map((row) => row.id));
    const interviewers = rows.map((row) => this.withAvailability(row, bookings.get(row.id) ?? []));
    const [{ count }] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS count FROM interview WHERE "isCancelled" = false AND "scheduledAt" >= now()`,
    );
    return { interviewers, scheduledInterviews: count as number };
  }

  async get(id: number) {
    const row = await this.find(id);
    const bookings = await this.bookings([id]);
    const interviews = await this.dataSource.query(
      `SELECT v.id, COALESCE(j.title, v."jobRole") AS "jobRole", v.type, v."scheduledAt", v."isCancelled",
              p.rating, p.recommendation, p.feedback,
              COALESCE(c."fullName", u."firstName" || ' ' || u."lastName") AS "candidateName"
         FROM interview_panel p
         JOIN interview v ON v.id = p."interviewId"
         LEFT JOIN application a ON a.id = v."applicationId"
         LEFT JOIN candidate c ON c.id = a."candidateId"
         LEFT JOIN job_posting j ON j.id = a."jobPostingId"
         LEFT JOIN "user" u ON u.id = v."candidateId"
        WHERE p."interviewerId" = $1
        ORDER BY v."scheduledAt" DESC`,
      [id],
    );
    return { interviewer: this.withAvailability(row, bookings.get(id) ?? []), interviews };
  }

  /** Accounts that can become interviewers: not Admin, and not already an interviewer. */
  async accounts() {
    const accounts = await this.dataSource.query(
      `SELECT u.id, u."firstName", u."lastName", u.email, u."phoneNumber"
         FROM "user" u
        WHERE u.role <> 'admin' AND COALESCE(u."userTypeId", '') <> $1
          AND NOT EXISTS (SELECT 1 FROM interviewer i WHERE i."userId" = u.id AND i."isDeleted" = false)
        ORDER BY u."firstName", u."lastName"`,
      [USER_TYPE_IDS.admin],
    );
    return { accounts };
  }

  async create(dto: CreateInterviewerDto) {
    const { accounts } = await this.accounts();
    if (!(accounts as { id: number }[]).some((account) => account.id === dto.userId)) {
      throw new BadRequestException('Choose a user account that is not an Admin or already an interviewer');
    }
    const columns = ['userId', ...PROFILE_COLUMNS, 'isDeleted'];
    const values = [dto.userId, ...PROFILE_COLUMNS.map((name) => dto[name]), false];
    const names = columns.map((name) => `"${name}"`).join(', ');
    const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
    // a previously deleted interviewer gets the old row back
    const updates = columns.slice(1).map((name) => `"${name}" = EXCLUDED."${name}"`).join(', ');

    const id = await this.saving(async (manager) => {
      await this.updateAccount(manager, dto.userId, dto);
      await manager.query(`UPDATE "user" SET "userTypeId" = $1, role = 'interviewer' WHERE id = $2`, [
        USER_TYPE_IDS.interviewer,
        dto.userId,
      ]);
      const [row] = await manager.query(
        `INSERT INTO interviewer (${names}) VALUES (${placeholders})
         ON CONFLICT ("userId") DO UPDATE SET ${updates}
         RETURNING id`,
        values,
      );
      return row.id as number;
    });
    return { success: true, message: 'Interviewer added', id };
  }

  async update(id: number, dto: UpdateInterviewerDto) {
    const { userId } = await this.find(id);
    const columns = PROFILE_COLUMNS.filter((name) => dto[name] !== undefined);
    await this.saving(async (manager) => {
      await this.updateAccount(manager, userId, dto);
      if (columns.length) {
        const assignments = columns.map((name, index) => `"${name}" = $${index + 1}`).join(', ');
        await manager.query(`UPDATE interviewer SET ${assignments} WHERE id = $${columns.length + 1}`, [
          ...columns.map((name) => dto[name]),
          id,
        ]);
      }
    });
    return { success: true, message: 'Interviewer updated', id };
  }

  /** Removes the interviewer profile and returns the account to the User role. */
  async remove(id: number) {
    const { userId } = await this.find(id);
    const [{ count }] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS count FROM interview_panel p JOIN interview v ON v.id = p."interviewId"
        WHERE p."interviewerId" = $1 AND v."isCancelled" = false AND v."scheduledAt" >= now()`,
      [id],
    );
    if (count) {
      throw new BadRequestException(`Cancel this interviewer's ${count} upcoming interview(s) first`);
    }
    await this.dataSource.transaction(async (manager) => {
      await manager.query(`UPDATE interviewer SET "isDeleted" = true WHERE id = $1`, [id]);
      await manager.query(`UPDATE "user" SET "userTypeId" = $1, role = 'user' WHERE id = $2 AND "userTypeId" = $3`, [
        USER_TYPE_IDS.user,
        userId,
        USER_TYPE_IDS.interviewer,
      ]);
    });
    return { success: true, message: 'Interviewer deleted' };
  }

  async setPhoto(id: number, file: Express.Multer.File | undefined) {
    const head = file?.buffer.subarray(0, 12);
    const isImage =
      head &&
      (head.subarray(0, 3).toString('hex') === 'ffd8ff' ||
        head.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ||
        (head.subarray(0, 4).toString() === 'RIFF' && head.subarray(8, 12).toString() === 'WEBP'));
    if (!file || !isImage) {
      throw new BadRequestException('Profile image must be a JPG, PNG or WebP file');
    }
    const { userId } = await this.find(id);
    const url = await this.cloudinary.uploadImage(file.buffer);
    await this.dataSource.query(`UPDATE "user" SET "profilePhoto" = $1 WHERE id = $2`, [url, userId]);
    return { success: true, message: 'Profile image saved', profilePhoto: url };
  }

  async assign(dto: AssignInterviewDto, adminId: number) {
    const start = new Date(dto.scheduledAt);
    if (start.getTime() <= Date.now()) {
      throw new BadRequestException('Choose a date and time in the future');
    }
    const [application] = await this.dataSource.query(
      `SELECT a.status, c."userId", j.title FROM application a
         JOIN candidate c ON c.id = a."candidateId" JOIN job_posting j ON j.id = a."jobPostingId"
        WHERE a.id = $1 AND c."isDeleted" = false AND j."isDeleted" = false`,
      [dto.applicationId],
    );
    if (!application) {
      throw new BadRequestException('Application not found');
    }
    if (!SCHEDULABLE.includes(application.status)) {
      throw new BadRequestException('Shortlist the candidate before scheduling an interview');
    }
    const rows: InterviewerRow[] = await this.dataSource.query(`${SELECT_INTERVIEWERS} AND i.id = ANY($1)`, [
      dto.interviewerIds,
    ]);
    if (!rows.length || rows.length !== dto.interviewerIds.length || rows.some((row) => !row.isActive)) {
      throw new BadRequestException('Only active interviewers can be assigned');
    }
    const bookings = await this.bookings(dto.interviewerIds);
    for (const row of rows) {
      if (row.userId === application.userId) {
        throw new BadRequestException('A candidate cannot interview themselves');
      }
      const reason = unavailableReason(row, bookings.get(row.id) ?? [], start);
      if (reason) {
        throw new ConflictException(`${row.firstName} ${row.lastName} ${reason}`);
      }
    }

    await this.dataSource.transaction(async (manager) => {
      const [interview] = await manager.query(
        `INSERT INTO interview ("applicationId", "jobRole", type, "scheduledAt", instructions)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [dto.applicationId, String(application.title).slice(0, 50), dto.type, start, dto.instructions ?? ''],
      );
      for (const interviewerId of dto.interviewerIds) {
        await manager.query(`INSERT INTO interview_panel ("interviewId", "interviewerId") VALUES ($1, $2)`, [
          interview.id,
          interviewerId,
        ]);
      }
      await setStatus(manager, dto.applicationId, 'INTERVIEW_SCHEDULED', adminId, `${dto.type} interview scheduled`);
    });
    return { success: true, message: 'Interview scheduled' };
  }

  /** Cancels the whole interview, for every interviewer on it. */
  async cancel(interviewId: number, adminId: number) {
    await this.dataSource.transaction(async (manager) => {
      // for UPDATE, TypeORM answers [rows, affectedCount]
      const [rows, affected] = await manager.query(
        `UPDATE interview SET "isCancelled" = true WHERE id = $1 AND "isCancelled" = false AND "scheduledAt" >= now()
         RETURNING "applicationId"`,
        [interviewId],
      );
      if (!affected) {
        throw new BadRequestException('Only an upcoming interview can be cancelled');
      }
      const { applicationId } = rows[0];
      if (!applicationId) return;
      const [{ count }] = await manager.query(
        `SELECT COUNT(*)::int AS count FROM interview WHERE "applicationId" = $1 AND "isCancelled" = false`,
        [applicationId],
      );
      const [application] = await manager.query(`SELECT status FROM application WHERE id = $1`, [applicationId]);
      if (!count && application?.status === 'INTERVIEW_SCHEDULED') {
        await setStatus(manager, applicationId, 'SHORTLISTED', adminId, 'Interview cancelled');
      }
    });
    return { success: true, message: 'Interview cancelled' };
  }

  async evaluate(id: number, interviewId: number, dto: EvaluationDto, userId: number) {
    await this.dataSource.transaction(async (manager) => {
      const [, affected] = await manager.query(
        `UPDATE interview_panel p SET rating = $1, recommendation = $2, feedback = $3
           FROM interview v
          WHERE v.id = p."interviewId" AND p."interviewId" = $4 AND p."interviewerId" = $5
            AND v."isCancelled" = false AND v."scheduledAt" <= now()`,
        [dto.rating, dto.recommendation, dto.feedback, interviewId, id],
      );
      if (!affected) {
        throw new BadRequestException('Feedback can be added once the interview has started');
      }
      // once everyone has answered, the application is ready for the Admin's decision
      const [open] = await manager.query(
        `SELECT v."applicationId", a.status,
                (SELECT COUNT(*)::int FROM interview o JOIN interview_panel p ON p."interviewId" = o.id
                  WHERE o."applicationId" = v."applicationId" AND o."isCancelled" = false AND p.rating IS NULL) AS waiting
           FROM interview v JOIN application a ON a.id = v."applicationId" WHERE v.id = $1`,
        [interviewId],
      );
      if (open && !open.waiting && ['INTERVIEW_SCHEDULED', 'INTERVIEW_IN_PROGRESS'].includes(open.status)) {
        await setStatus(manager, open.applicationId, 'INTERVIEW_COMPLETED', userId, 'All feedback submitted');
      }
    });
    return { success: true, message: 'Evaluation saved' };
  }

  async mine(userId: number) {
    const id = await this.ownId(userId);
    const interviews = await this.dataSource.query(
      `SELECT v.id, v.type, v."scheduledAt", v.instructions, COALESCE(j.title, v."jobRole") AS "jobTitle",
              COALESCE(c."fullName", u."firstName" || ' ' || u."lastName") AS "candidateName",
              p.rating, p.recommendation, p.feedback
         FROM interview_panel p
         JOIN interview v ON v.id = p."interviewId"
         LEFT JOIN application a ON a.id = v."applicationId"
         LEFT JOIN candidate c ON c.id = a."candidateId"
         LEFT JOIN job_posting j ON j.id = a."jobPostingId"
         LEFT JOIN "user" u ON u.id = v."candidateId"
        WHERE p."interviewerId" = $1 AND v."isCancelled" = false
        ORDER BY v."scheduledAt" DESC`,
      [id],
    );
    return { interviews };
  }

  async evaluateMine(userId: number, interviewId: number, dto: EvaluationDto) {
    return this.evaluate(await this.ownId(userId), interviewId, dto, userId);
  }

  private async ownId(userId: number): Promise<number> {
    const [row] = await this.dataSource.query(`SELECT id FROM interviewer WHERE "userId" = $1 AND "isDeleted" = false`, [userId]);
    if (!row) {
      throw new ForbiddenException('You do not have an interviewer profile');
    }
    return row.id;
  }

  private async find(id: number): Promise<InterviewerRow> {
    const [row] = await this.dataSource.query(`${SELECT_INTERVIEWERS} AND i.id = $1`, [id]);
    if (!row) {
      throw new NotFoundException('Interviewer not found');
    }
    return row;
  }

  /** Start times of each interviewer's live interviews from yesterday on. */
  private async bookings(ids: number[]): Promise<Map<number, Date[]>> {
    const rows: { interviewerId: number; scheduledAt: Date }[] = await this.dataSource.query(
      `SELECT p."interviewerId", v."scheduledAt" FROM interview_panel p JOIN interview v ON v.id = p."interviewId"
        WHERE p."interviewerId" = ANY($1) AND v."isCancelled" = false AND v."scheduledAt" >= now() - interval '2 days'`,
      [ids],
    );
    const byId = new Map<number, Date[]>();
    for (const row of rows) {
      byId.set(row.interviewerId, [...(byId.get(row.interviewerId) ?? []), new Date(row.scheduledAt)]);
    }
    return byId;
  }

  private withAvailability(row: InterviewerRow, booked: Date[]) {
    const today = inTimeZone(new Date(), row.timeZone).date;
    const todayCount = booked.filter((at) => inTimeZone(at, row.timeZone).date === today).length;
    const availability = !row.isActive ? 'Unavailable' : todayCount >= row.maxPerDay ? 'Fully Booked' : 'Available';
    return { ...row, availability, upcomingInterviews: booked.filter((at) => at.getTime() >= Date.now()).length };
  }

  private async updateAccount(manager: EntityManager, userId: number, dto: UpdateInterviewerDto) {
    const columns = ACCOUNT_COLUMNS.filter((name) => dto[name] !== undefined);
    if (!columns.length) return;
    const assignments = columns.map((name, index) => `"${name}" = $${index + 1}`).join(', ');
    await manager.query(`UPDATE "user" SET ${assignments} WHERE id = $${columns.length + 1}`, [
      ...columns.map((name) => dto[name]),
      userId,
    ]);
  }

  private async saving<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    try {
      return await this.dataSource.transaction(work);
    } catch (error) {
      // 23505 = Postgres unique violation
      if ((error as { driverError?: { code?: string } }).driverError?.code === '23505') {
        throw new ConflictException('Email or phone number is already used by another account');
      }
      throw error;
    }
  }
}
