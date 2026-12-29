import type { EntityManager } from 'typeorm';

/** Column names come only from the caller's fixed list; values are always bound. */
export async function insertRow(db: Pick<EntityManager, 'query'>, table: string, columns: readonly string[], data: object) {
  const used = columns.filter((name) => (data as Record<string, unknown>)[name] !== undefined);
  const [row] = await db.query(
    `INSERT INTO ${table} (${used.map((name) => `"${name}"`).join(', ')})
     VALUES (${used.map((_, index) => `$${index + 1}`).join(', ')}) RETURNING id`,
    used.map((name) => (data as Record<string, unknown>)[name]),
  );
  return row.id as number;
}

export async function updateRow(
  db: Pick<EntityManager, 'query'>, table: string, columns: readonly string[], data: object, id: number,
) {
  const used = columns.filter((name) => (data as Record<string, unknown>)[name] !== undefined);
  if (!used.length) return;
  await db.query(
    `UPDATE ${table} SET ${used.map((name, index) => `"${name}" = $${index + 1}`).join(', ')} WHERE id = $${used.length + 1}`,
    [...used.map((name) => (data as Record<string, unknown>)[name]), id],
  );
}

/** 23505 = Postgres unique violation */
export const isDuplicate = (error: unknown) => (error as { driverError?: { code?: string } }).driverError?.code === '23505';
