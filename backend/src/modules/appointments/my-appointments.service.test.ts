import { users } from '@physiobook/db';
import { MY_APPOINTMENTS_PAST_LIMIT_DEFAULT } from '@physiobook/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestDatabase, type TestDatabase } from '../../../tests/helpers/test-db.js';
import { updateSettings } from '../settings/settings.service.js';

import { listMyAppointments } from './my-appointments.service.js';

type Status = 'active' | 'cancelled' | 'cancelled_by_admin';

const onDay = (day: number, hourUtc: number) =>
  `2026-11-${String(day).padStart(2, '0')}T${String(hourUtc).padStart(2, '0')}:00:00.000Z`;

// Mid-appointment, so a 10:00Z slot on the 9th is in progress.
const NOW = new Date('2026-11-09T10:30:00Z');

describe('listMyAppointments', () => {
  let database: TestDatabase;
  let adminId: string;
  let noraId: string;
  let olafId: string;

  const list = ({ now = NOW, patient = noraId, limit = MY_APPOINTMENTS_PAST_LIMIT_DEFAULT } = {}) =>
    listMyAppointments(patient, { limit }, { db: database.db, now: () => now });

  const startsOf = async (options?: Parameters<typeof list>[0]) => {
    const { upcoming, past } = await list(options);
    return { upcoming: upcoming.map(({ start }) => start), past: past.map(({ start }) => start) };
  };

  const insertAppointment = async (
    start: string,
    { patient = noraId, status = 'active' }: { patient?: string; status?: Status } = {},
  ) => {
    const { rows } = await database.pool.query<{ id: string }>(
      `WITH block AS (
         INSERT INTO calendar_blocks (practitioner_id, kind, status, period)
         VALUES ($1, 'appointment', $2, tstzrange($3, $3::timestamptz + interval '1 hour', '[)'))
         RETURNING id
       )
       INSERT INTO appointments (block_id, user_id) SELECT id, $4 FROM block RETURNING id`,
      [adminId, status, start, patient],
    );
    return rows[0]!.id;
  };

  const insertPatient = async (email: string, fullName: string) => {
    const [patient] = await database.db
      .insert(users)
      .values({ email, passwordHash: 'not-a-real-hash', fullName })
      .returning({ id: users.id });
    return patient!.id;
  };

  const setCutoffHours = (hours: number) =>
    updateSettings(
      { timezone: 'Europe/Warsaw', reminder_lead_hours: 24, cancellation_cutoff_hours: hours },
      { db: database.db },
    );

  beforeAll(async () => {
    database = await createTestDatabase();

    const [admin] = await database.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'));
    adminId = admin!.id;

    noraId = await insertPatient('nora@example.com', 'Nora Patient');
    olafId = await insertPatient('olaf@example.com', 'Olaf Patient');
  });

  beforeEach(async () => {
    await database.pool.query('TRUNCATE calendar_blocks CASCADE');
    await setCutoffHours(24);
  });

  afterAll(async () => {
    await database?.drop();
  });

  it('Returns empty lists when the caller has no appointments', async () => {
    await expect(list()).resolves.toEqual({ upcoming: [], past: [] });
  });

  it('Returns each appointment with its start, end and status, upcoming ones with cancellation details', async () => {
    const past = await insertAppointment(onDay(2, 9));
    const upcoming = await insertAppointment(onDay(16, 9));

    await expect(list()).resolves.toEqual({
      upcoming: [
        {
          id: upcoming,
          start: onDay(16, 9),
          end: onDay(16, 10),
          status: 'active',
          can_cancel: true,
          cancellable_until: onDay(15, 9),
        },
      ],
      past: [{ id: past, start: onDay(2, 9), end: onDay(2, 10), status: 'active' }],
    });
  });

  it('Excludes other patients’ appointments', async () => {
    await insertAppointment(onDay(2, 9), { patient: olafId });
    await insertAppointment(onDay(16, 9), { patient: olafId });
    await insertAppointment(onDay(16, 10));

    expect(await startsOf()).toEqual({ upcoming: [onDay(16, 10)], past: [] });
  });

  it('Puts appointments starting after now in upcoming, and in-progress ones in past', async () => {
    await insertAppointment(onDay(9, 10));
    await insertAppointment(onDay(9, 11));

    expect(await startsOf()).toEqual({ upcoming: [onDay(9, 11)], past: [onDay(9, 10)] });
  });

  it('Puts an appointment starting exactly now in past', async () => {
    await insertAppointment(onDay(9, 11));

    expect(await startsOf({ now: new Date(onDay(9, 11)) })).toEqual({
      upcoming: [],
      past: [onDay(9, 11)],
    });
  });

  it('Orders upcoming soonest-first and past most-recent-first, whatever the insertion order', async () => {
    await insertAppointment(onDay(3, 9));
    await insertAppointment(onDay(18, 9));
    await insertAppointment(onDay(5, 9));
    await insertAppointment(onDay(12, 9));
    await insertAppointment(onDay(4, 9));
    await insertAppointment(onDay(16, 9));

    expect(await startsOf()).toEqual({
      upcoming: [onDay(12, 9), onDay(16, 9), onDay(18, 9)],
      past: [onDay(5, 9), onDay(4, 9), onDay(3, 9)],
    });
  });

  it('Includes cancelled appointments with their status in both lists', async () => {
    await insertAppointment(onDay(2, 9), { status: 'cancelled' });
    await insertAppointment(onDay(16, 9), { status: 'cancelled_by_admin' });

    const { upcoming, past } = await list();

    expect(upcoming.map(({ status }) => status)).toEqual(['cancelled_by_admin']);
    expect(past.map(({ status }) => status)).toEqual(['cancelled']);
  });

  it.each<[string, string, boolean]>([
    ['well outside the cutoff', onDay(16, 9), true],
    ['exactly at the cutoff', onDay(10, 10), true],
    ['just inside the cutoff', onDay(10, 9), false],
    ['inside the cutoff', onDay(9, 12), false],
  ])('Sets can_cancel for an active appointment %s', async (_, start, canCancel) => {
    await insertAppointment(start);

    const [appointment] = (await list({ now: new Date('2026-11-09T10:00:00Z') })).upcoming;

    expect(appointment?.can_cancel).toBe(canCancel);
  });

  it.each<Status>(['cancelled', 'cancelled_by_admin'])(
    'Never lets a %s appointment be cancelled, but still reports its cutoff',
    async (status) => {
      await insertAppointment(onDay(16, 9), { status });

      const [appointment] = (await list()).upcoming;

      expect(appointment).toMatchObject({ can_cancel: false, cancellable_until: onDay(15, 9) });
    },
  );

  it('Computes the cutoff from the practice settings', async () => {
    await setCutoffHours(48);
    await insertAppointment(onDay(10, 12));

    const [appointment] = (await list()).upcoming;

    expect(appointment).toMatchObject({ can_cancel: false, cancellable_until: onDay(8, 12) });
  });

  it('Caps past at the most recent appointments up to the limit, leaving upcoming whole', async () => {
    await insertAppointment(onDay(2, 9));
    await insertAppointment(onDay(3, 9));
    await insertAppointment(onDay(4, 9));
    await insertAppointment(onDay(16, 9));
    await insertAppointment(onDay(17, 9));

    expect(await startsOf({ limit: 2 })).toEqual({
      upcoming: [onDay(16, 9), onDay(17, 9)],
      past: [onDay(4, 9), onDay(3, 9)],
    });
  });
});
