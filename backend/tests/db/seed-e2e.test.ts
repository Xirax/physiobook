import { businessHours, practiceSettings } from '@physiobook/db';
import { E2E_SCHEDULE, seedE2e } from '@physiobook/db/seed-e2e';
import { asc } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestDatabase, type TestDatabase } from '../helpers/test-db.js';

describe('e2e seed', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  });

  afterAll(async () => {
    await database?.drop();
  });

  const hours = () =>
    database.db
      .select({
        dayOfWeek: businessHours.dayOfWeek,
        opensAt: businessHours.opensAt,
        closesAt: businessHours.closesAt,
      })
      .from(businessHours)
      .orderBy(asc(businessHours.dayOfWeek));

  const everyDay = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    opensAt: E2E_SCHEDULE.opensAt,
    closesAt: E2E_SCHEDULE.closesAt,
  }));

  it('Opens the practice every day in the e2e timezone', async () => {
    await seedE2e(database.connectionString);

    const [settings] = await database.db.select().from(practiceSettings);
    expect(settings?.timezone).toBe(E2E_SCHEDULE.timezone);
    expect(await hours()).toEqual(everyDay);
  });

  it('Replaces existing hours and can be rerun', async () => {
    await database.pool.query(
      `INSERT INTO business_hours (day_of_week, opens_at, closes_at) VALUES (1, '06:00', '07:00')`,
    );

    await seedE2e(database.connectionString);
    await seedE2e(database.connectionString);

    expect(await hours()).toEqual(everyDay);
  });
});
