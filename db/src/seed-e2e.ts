import { fileURLToPath } from 'node:url';

import { eq } from 'drizzle-orm';

import { createDatabase } from './client.js';
import { requireDatabaseUrl } from './env.js';
import { businessHours, practiceSettings } from './schema/index.js';

export const E2E_SCHEDULE = {
  timezone: 'Europe/Warsaw',
  opensAt: '08:00:00',
  closesAt: '18:00:00',
} as const;

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/**
 * The known schedule Playwright runs against: open every day, so a bookable
 * slot exists whatever day the suite runs. Overwrites the timezone and every
 * business-hours row; never point it at a database whose schedule matters.
 */
export async function seedE2e(connectionString: string): Promise<void> {
  const { db, close } = createDatabase(connectionString, { max: 1 });

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(practiceSettings)
        .set({ timezone: E2E_SCHEDULE.timezone })
        .where(eq(practiceSettings.id, 1));

      await tx.delete(businessHours);
      await tx.insert(businessHours).values(
        EVERY_DAY.map((dayOfWeek) => ({
          dayOfWeek,
          opensAt: E2E_SCHEDULE.opensAt,
          closesAt: E2E_SCHEDULE.closesAt,
        })),
      );
    });
  } finally {
    await close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await seedE2e(requireDatabaseUrl());
  console.log(
    `E2E seed complete: open daily ${E2E_SCHEDULE.opensAt}-${E2E_SCHEDULE.closesAt} ${E2E_SCHEDULE.timezone}.`,
  );
}
