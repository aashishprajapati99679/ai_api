import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { CreateApplicationDto, UpdateApplicationDto } from './hiring.dto.js';
import { setStatus } from './history.js';
import { insertRow, isDuplicate } from './sql.js';
import { NEXT_STATUSES, type ApplicationStatus } from './workflow.js';

const SELECT = `
  SELECT a.id, a.status, a."appliedAt", a.remarks, a."candidateId", a."jobPostingId",
         c."fullName", c.email, c.experience, j.title, j.department,
         (SELECT string_agg(DISTINCT u."firstName" || ' ' || u."lastName", ', ')
            FROM interview v
            JOIN interview_panel p ON p."interviewId" = v.id
            JOIN interviewer i ON i.id = p."interviewerId"
            JOIN "user" u ON u.id = i."userId"
           WHERE v."applicationId" = a.id AND v."isCancelled" = false) AS interviewers
    FROM application a
    JOIN candidate c ON c.id = a."candidateId"
    JOIN job_posting j ON j.id = a."jobPostingId"
   WHERE c."isDeleted" = false AND j."isDeleted" = false`;

@Injectable()
export class ApplicationsService {
  constructor(private readonly dataSource: DataSource) {}

  async list() {
    const applications: { status: ApplicationStatus }[] = await this.dataSource.query(`${SELECT} ORDER BY a."appliedAt" DESC`);
    return { applications: applications.map((row) => ({ ...row, nextStatuses: NEXT_STATUSES[row.status] })) };
  }

  async get(id: number) {
    const application = await this.find(id);
    const [candidate] = await this.dataSource.query(`SELECT * FROM candidate WHERE id = $1`, [application.candidateId]);
    const { resumePublicId, ...profile } = candidate;
    const [jobPosting] = await this.dataSource.query(
      `SELECT title, department, description, responsibilities, "requiredSkills", "minExperience", "maxExperience"
         FROM job_posting WHERE id = $1`,
      [application.jobPostingId],
    );
    const history = await this.dataSource.query(
      `SELECT h.id, h."previousStatus", h."newStatus", h."updatedAt", h.remarks,
              u."firstName" || ' ' || u."lastName" AS "updatedBy"
         FROM application_history h LEFT JOIN "user" u ON u.id = h."updatedById"
        WHERE h."applicationId" = $1 ORDER BY h.id DESC`,
      [id],
    );
    const interviews = await this.dataSource.query(
      `SELECT v.id, v.type, v."scheduledAt", v."isCancelled", v.instructions,
              u."firstName" || ' ' || u."lastName" AS interviewer, p.rating, p.recommendation, p.feedback
         FROM interview v
         JOIN interview_panel p ON p."interviewId" = v.id
         JOIN interviewer i ON i.id = p."interviewerId"
         JOIN "user" u ON u.id = i."userId"
        WHERE v."applicationId" = $1 ORDER BY v."scheduledAt" DESC`,
      [id],
    );
    return {
      application: { ...application, nextStatuses: NEXT_STATUSES[application.status] },
      candidate: { ...profile, hasResume: !!resumePublicId },
      jobPosting,
      history,
      interviews,
    };
  }

  async create(dto: CreateApplicationDto, userId: number) {
    const [job] = await this.dataSource.query(
      `SELECT status, deadline::text AS deadline FROM job_posting WHERE id = $1 AND "isDeleted" = false`,
      [dto.jobPostingId],
    );
    if (!job) throw new BadRequestException('Job posting not found');
    if (job.status !== 'Published') throw new BadRequestException('Applications can only be added to a published job');
    if (job.deadline && job.deadline < new Date().toISOString().slice(0, 10)) {
      throw new BadRequestException('The application deadline for this job has passed');
    }
    const [candidate] = await this.dataSource.query(`SELECT id FROM candidate WHERE id = $1 AND "isDeleted" = false`, [dto.candidateId]);
    if (!candidate) throw new BadRequestException('Candidate not found');

    try {
      const id = await this.dataSource.transaction(async (manager) => {
        const created = await insertRow(manager, 'application', ['candidateId', 'jobPostingId'], dto);
        await manager.query(
          `INSERT INTO application_history ("applicationId", "newStatus", "updatedById", remarks) VALUES ($1, 'APPLIED', $2, '')`,
          [created, userId],
        );
        return created;
      });
      return { success: true, id, message: 'Application added' };
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('This candidate has already applied for this job');
      throw error;
    }
  }

  async update(id: number, dto: UpdateApplicationDto, userId: number) {
    const current = await this.find(id);
    const { status } = dto;
    if (status && !NEXT_STATUSES[current.status].includes(status)) {
      throw new BadRequestException(`An application cannot move from ${current.status} to ${status}`);
    }
    await this.dataSource.transaction(async (manager) => {
      if (status) await setStatus(manager, id, status, userId, dto.note ?? '');
      if (dto.remarks !== undefined) {
        await manager.query(`UPDATE application SET remarks = $1 WHERE id = $2`, [dto.remarks, id]);
      }
    });
    return { success: true, id, message: 'Application updated' };
  }

  /** Removes the application with its history and interviews. */
  async remove(id: number) {
    await this.find(id);
    await this.dataSource.query(`DELETE FROM application WHERE id = $1`, [id]);
    return { success: true, message: 'Application deleted' };
  }

  private async find(id: number) {
    const [application] = await this.dataSource.query(`${SELECT} AND a.id = $1`, [id]);
    if (!application) throw new NotFoundException('Application not found');
    return application as { status: ApplicationStatus; candidateId: number; jobPostingId: number };
  }
}
