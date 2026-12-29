import type { EntityManager } from 'typeorm';
import type { ApplicationStatus } from './workflow.js';

/** Moves an application to a status and records who did it. */
export async function setStatus(
  db: Pick<EntityManager, 'query'>, applicationId: number, status: ApplicationStatus, userId: number, remarks = '',
) {
  const [application] = await db.query(`SELECT status FROM application WHERE id = $1 FOR UPDATE`, [applicationId]);
  if (!application || application.status === status) return;
  await db.query(`UPDATE application SET status = $1 WHERE id = $2`, [status, applicationId]);
  await db.query(
    `INSERT INTO application_history ("applicationId", "previousStatus", "newStatus", "updatedById", remarks)
     VALUES ($1, $2, $3, $4, $5)`,
    [applicationId, application.status, status, userId, remarks],
  );
}
