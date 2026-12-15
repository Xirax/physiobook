import { createDatabase } from '@physiobook/db';

export function databaseUrl(): string {
  const url = process.env['DATABASE_URL'];
  if (url === undefined || url === '') {
    throw new Error('Set DATABASE_URL, or keep it in the root .env, to reach the e2e database.');
  }

  return url;
}

export interface Occupancy {
  blocks: number;
  appointments: number;
}

export async function activeOccupancyAt(
  start: string,
  practitionerEmail: string,
): Promise<Occupancy> {
  const { pool, close } = createDatabase(databaseUrl(), { max: 1 });

  try {
    const { rows } = await pool.query<Occupancy>(
      `SELECT count(*)::int AS blocks, count(appointments.id)::int AS appointments
         FROM calendar_blocks
         JOIN users AS practitioner ON practitioner.id = calendar_blocks.practitioner_id
         LEFT JOIN appointments ON appointments.block_id = calendar_blocks.id
        WHERE practitioner.email = $2
          AND calendar_blocks.status = 'active'
          AND lower(calendar_blocks.period) = $1::timestamptz`,
      [start, practitionerEmail],
    );

    return rows[0] ?? { blocks: 0, appointments: 0 };
  } finally {
    await close();
  }
}
