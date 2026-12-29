import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { JobPostingDto } from './hiring.dto.js';
import { insertRow, updateRow } from './sql.js';

const COLUMNS = [
  'title', 'department', 'designation', 'employmentType', 'workMode', 'location', 'openings', 'minExperience',
  'maxExperience', 'minSalary', 'maxSalary', 'currency', 'description', 'responsibilities', 'requiredSkills',
  'preferredSkills', 'qualifications', 'certifications', 'deadline', 'status',
] as const;

const NEEDED_TO_PUBLISH: [string, string][] = [
  ['department', 'Department'], ['designation', 'Designation'], ['location', 'Location'],
  ['description', 'Job description'], ['responsibilities', 'Key responsibilities'],
  ['requiredSkills', 'Required skills'], ['qualifications', 'Qualifications'], ['deadline', 'Application deadline'],
];

// deadline as text, so no time zone can move the date
const SELECT = `
  SELECT j.id, ${COLUMNS.map((name) => (name === 'deadline' ? `j.deadline::text AS deadline` : `j."${name}"`)).join(', ')},
         j."publishedAt",
         (SELECT COUNT(*)::int FROM application a JOIN candidate c ON c.id = a."candidateId"
           WHERE a."jobPostingId" = j.id AND c."isDeleted" = false) AS applications
    FROM job_posting j
   WHERE j."isDeleted" = false`;

@Injectable()
export class JobPostingsService {
  constructor(private readonly dataSource: DataSource) {}

  async list() {
    return { jobPostings: await this.dataSource.query(`${SELECT} ORDER BY j."createdAt" DESC`) };
  }

  async get(id: number) {
    const jobPosting = await this.find(id);
    const applications = await this.dataSource.query(
      `SELECT a.id, a.status, a."appliedAt", c.id AS "candidateId", c."fullName", c.email, c.experience
         FROM application a JOIN candidate c ON c.id = a."candidateId"
        WHERE a."jobPostingId" = $1 AND c."isDeleted" = false
        ORDER BY a."appliedAt" DESC`,
      [id],
    );
    return { jobPosting, applications };
  }

  async create(dto: JobPostingDto) {
    if (!dto.title) throw new BadRequestException('Job title is required');
    this.check(dto);
    const id = await insertRow(this.dataSource, 'job_posting', COLUMNS, dto);
    if (dto.status === 'Published') await this.markPublished(id);
    return { success: true, id, message: dto.status === 'Published' ? 'Job published' : 'Job saved' };
  }

  async update(id: number, dto: JobPostingDto) {
    const current = await this.find(id);
    const changes = Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined));
    // only publishing or editing a live job needs it complete; closing one never does
    const statusOnly = Object.keys(changes).join() === 'status';
    this.check({ ...current, ...changes }, !(statusOnly && dto.status !== 'Published'));
    await updateRow(this.dataSource, 'job_posting', COLUMNS, dto, id);
    if (dto.status === 'Published') await this.markPublished(id);
    return { success: true, id, message: 'Job updated' };
  }

  /** Kept in the database, so applications and interviews keep their history. */
  async remove(id: number) {
    await this.find(id);
    const [{ count }] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS count FROM interview v JOIN application a ON a.id = v."applicationId"
        WHERE a."jobPostingId" = $1 AND v."isCancelled" = false AND v."scheduledAt" >= now()`,
      [id],
    );
    if (count) throw new BadRequestException(`Cancel the ${count} upcoming interview(s) for this job first`);
    await this.dataSource.query(`UPDATE job_posting SET "isDeleted" = true WHERE id = $1`, [id]);
    return { success: true, message: 'Job deleted' };
  }

  private check(job: object, complete = true) {
    const value = job as Record<string, unknown>;
    const number = (name: string) => (value[name] ?? null) as number | null;
    const [minExperience, maxExperience, minSalary, maxSalary] = [
      number('minExperience'), number('maxExperience'), number('minSalary'), number('maxSalary'),
    ];
    if (minExperience !== null && maxExperience !== null && minExperience > maxExperience) {
      throw new BadRequestException('Minimum experience cannot be more than maximum experience');
    }
    if (minSalary !== null && maxSalary !== null && minSalary > maxSalary) {
      throw new BadRequestException('Minimum salary cannot be more than maximum salary');
    }
    if (!complete || value.status !== 'Published') return;
    const missing = NEEDED_TO_PUBLISH.filter(([name]) => !value[name] || (value[name] as string[]).length === 0);
    if (missing.length) {
      throw new BadRequestException(`To publish, fill in: ${missing.map(([, label]) => label).join(', ')}`);
    }
    if (String(value.deadline).slice(0, 10) < new Date().toISOString().slice(0, 10)) {
      throw new BadRequestException('The application deadline has passed');
    }
  }

  private async markPublished(id: number) {
    await this.dataSource.query(`UPDATE job_posting SET "publishedAt" = now() WHERE id = $1 AND "publishedAt" IS NULL`, [id]);
  }

  private async find(id: number) {
    const [job] = await this.dataSource.query(`${SELECT} AND j.id = $1`, [id]);
    if (!job) throw new NotFoundException('Job posting not found');
    return job as Record<string, unknown>;
  }
}
