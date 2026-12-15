import { createDatabase } from '@physiobook/db';

export function databaseUrl(): string {
  const url = process.env['DATABASE_URL'];
  if (url === undefined || url === '') {
    throw new Error('Set DATABASE_URL, or keep it in the root .env, to reach the e2e database.');
  }

  return url;
}

export async function activeAppointmentsAt(start: string): Promise<number> {
  const { pool, close } = createDatabase(databaseUrl(), { max: 1 });

  try {
    const { rows } = await pool.query<{ total: number }>(
      `SELECT count(*)::int AS total
         FROM appointments
         JOIN calendar_blocks ON calendar_blocks.id = appointments.block_id
        WHERE calendar_blocks.status = 'active'
          AND lower(calendar_blocks.period) = $1::timestamptz`,
      [start],
    );

    return rows[0]?.total ?? 0;
  } finally {
    await close();
  }
}
