import { BadGatewayException, BadRequestException, ConflictException, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CloudinaryService } from '../../cloudinary/cloudinary.service.js';
import { USER_TYPE_IDS } from '../permissions/user-types.js';
import type { CandidateDto } from './hiring.dto.js';
import { insertRow, isDuplicate, updateRow } from './sql.js';

const COLUMNS = [
  'fullName', 'email', 'phoneNumber', 'address', 'currentJobTitle', 'currentCompany', 'experience', 'skills',
  'education', 'certifications', 'linkedInUrl', 'githubUrl', 'portfolioUrl',
] as const;

// the status is that of the newest application; NEW when there is none
const SELECT = `
  SELECT c.id, ${COLUMNS.map((name) => `c."${name}"`).join(', ')}, c."photoUrl", c."createdAt",
         c."resumePublicId" IS NOT NULL AS "hasResume",
         COALESCE(latest.status, 'NEW') AS status, latest.title AS "appliedJob", latest."appliedAt" AS "appliedAt"
    FROM candidate c
    LEFT JOIN LATERAL (
      SELECT a.status, a."appliedAt", j.title FROM application a JOIN job_posting j ON j.id = a."jobPostingId"
       WHERE a."candidateId" = c.id AND j."isDeleted" = false ORDER BY a."appliedAt" DESC, a.id DESC LIMIT 1
    ) latest ON true
   WHERE c."isDeleted" = false`;

@Injectable()
export class CandidatesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async list() {
    return { candidates: await this.dataSource.query(`${SELECT} ORDER BY c."createdAt" DESC`) };
  }

  async get(id: number) {
    const candidate = await this.find(id);
    const applications = await this.dataSource.query(
      `SELECT a.id, a.status, a."appliedAt", j.title
         FROM application a JOIN job_posting j ON j.id = a."jobPostingId"
        WHERE a."candidateId" = $1 ORDER BY a."appliedAt" DESC`,
      [id],
    );
    const interviews = await this.dataSource.query(
      `SELECT v.id, v.type, v."scheduledAt", v."isCancelled", j.title,
              u."firstName" || ' ' || u."lastName" AS interviewer, p.rating, p.recommendation, p.feedback
         FROM interview v
         JOIN application a ON a.id = v."applicationId"
         JOIN job_posting j ON j.id = a."jobPostingId"
         JOIN interview_panel p ON p."interviewId" = v.id
         JOIN interviewer i ON i.id = p."interviewerId"
         JOIN "user" u ON u.id = i."userId"
        WHERE a."candidateId" = $1 ORDER BY v."scheduledAt" DESC`,
      [id],
    );
    return { candidate, applications, interviews };
  }

  async create(dto: CandidateDto) {
    if (!dto.fullName || !dto.email || !dto.phoneNumber) {
      throw new BadRequestException('Full name, email and phone number are required');
    }
    // a deleted candidate with this email comes back instead of being duplicated
    const [deleted] = await this.dataSource.query(`SELECT id FROM candidate WHERE email = $1 AND "isDeleted" = true`, [dto.email]);
    const id = await this.unique(async () => {
      if (!deleted) return insertRow(this.dataSource, 'candidate', COLUMNS, dto);
      await updateRow(this.dataSource, 'candidate', COLUMNS, dto, deleted.id);
      await this.dataSource.query(`UPDATE candidate SET "isDeleted" = false WHERE id = $1`, [deleted.id]);
      return deleted.id as number;
    });
    return { success: true, id, message: 'Candidate added' };
  }

  async update(id: number, dto: CandidateDto) {
    await this.find(id);
    await this.unique(() => updateRow(this.dataSource, 'candidate', COLUMNS, dto, id));
    return { success: true, id, message: 'Candidate updated' };
  }

  async remove(id: number) {
    await this.find(id);
    const [{ count }] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS count FROM interview v JOIN application a ON a.id = v."applicationId"
        WHERE a."candidateId" = $1 AND v."isCancelled" = false AND v."scheduledAt" >= now()`,
      [id],
    );
    if (count) throw new BadRequestException(`Cancel this candidate's ${count} upcoming interview(s) first`);
    await this.dataSource.query(`UPDATE candidate SET "isDeleted" = true WHERE id = $1`, [id]);
    return { success: true, message: 'Candidate deleted' };
  }

  /** Makes a candidate for every registered User account that has none yet. */
  async importRegistered() {
    const rows = await this.dataSource.query(
      `INSERT INTO candidate ("userId", "fullName", email, "phoneNumber", "photoUrl", "currentJobTitle",
                              "currentCompany", experience, skills, education, certifications, "linkedInUrl",
                              "githubUrl", "portfolioUrl", "resumePublicId")
       SELECT u.id, u."firstName" || ' ' || u."lastName", u.email, u."phoneNumber", u."profilePhoto",
              COALESCE(u."currentJobTitle", ''), COALESCE(u."currentCompany", ''), u."totalExperience",
              u."technicalSkills",
              u.degree || ', ' || u."collegeName" || ' (' || u."graduationYear" || ')',
              COALESCE(array_to_string(u.certifications, E'\\n'), ''), COALESCE(u."linkedInUrl", ''),
              COALESCE(u."githubUrl", ''), COALESCE(u."portfolioUrl", ''), u."resumePublicId"
         FROM "user" u
        WHERE u.role = 'user' AND COALESCE(u."userTypeId", $1) = $1
          AND NOT EXISTS (SELECT 1 FROM candidate c WHERE c."userId" = u.id OR c.email = u.email)
       RETURNING id`,
      [USER_TYPE_IDS.user],
    );
    return { success: true, message: `${rows.length} candidate(s) imported` };
  }

  async setResume(id: number, file: Express.Multer.File | undefined) {
    if (!file || file.buffer.subarray(0, 5).toString() !== '%PDF-') {
      throw new BadRequestException('Resume must be a PDF file');
    }
    await this.find(id);
    // the previous file is left in place: a user account may still point at it
    const { public_id } = await this.cloudinary.uploadPdf(file.buffer);
    await this.dataSource.query(`UPDATE candidate SET "resumePublicId" = $1 WHERE id = $2`, [public_id, id]);
    return { success: true, message: 'Resume saved' };
  }

  async setPhoto(id: number, file: Express.Multer.File | undefined) {
    const hex = file?.buffer.subarray(0, 12).toString('hex') ?? '';
    if (!file || !/^(ffd8ff|89504e470d0a1a0a|52494646.{8}57454250)/.test(hex)) {
      throw new BadRequestException('Profile image must be a JPG, PNG or WebP file');
    }
    await this.find(id);
    const url = await this.cloudinary.uploadImage(file.buffer);
    await this.dataSource.query(`UPDATE candidate SET "photoUrl" = $1 WHERE id = $2`, [url, id]);
    return { success: true, message: 'Profile image saved' };
  }

  /** Streamed through the API, so the stored file never gets a shareable address. */
  async resume(id: number) {
    const [row] = await this.dataSource.query(`SELECT "resumePublicId" FROM candidate WHERE id = $1 AND "isDeleted" = false`, [id]);
    if (!row?.resumePublicId) throw new NotFoundException('No resume uploaded');
    const response = await fetch(this.cloudinary.getPdfUrl(row.resumePublicId));
    if (!response.ok) throw new BadGatewayException('The resume could not be fetched');
    return new StreamableFile(Buffer.from(await response.arrayBuffer()), { type: 'application/pdf' });
  }

  private async find(id: number) {
    const [candidate] = await this.dataSource.query(`${SELECT} AND c.id = $1`, [id]);
    if (!candidate) throw new NotFoundException('Candidate not found');
    return candidate;
  }

  private async unique<T>(work: () => Promise<T>) {
    try {
      return await work();
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('A candidate with this email already exists');
      throw error;
    }
  }
}
