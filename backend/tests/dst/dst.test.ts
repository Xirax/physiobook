import { errorCodes } from '@physiobook/shared';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { sendReminders } from '../../src/jobs/send-reminder.job.js';
import type { Mailer, MailMessage } from '../../src/lib/mailer.js';
import { buildTestApp } from '../helpers/test-app.js';
import { createTestDatabase, type TestDatabase } from '../helpers/test-db.js';

// Europe/Warsaw, 2026. Both switches fall on a Sunday at 01:00Z:
// spring forward 2026-03-29, 02:00 CET -> 03:00 CEST (02:00 local never happens);
// fall back 2026-10-25, 03:00 CEST -> 02:00 CET (02:00 local happens twice).
const SPRING = {
  day: '2026-03-29',
  now: new Date('2026-03-20T12:00:00Z'),
  slots: [
    '2026-03-28T23:00:00.000Z', // 00:00 CET
    '2026-03-29T00:00:00.000Z', // 01:00 CET
    '2026-03-29T01:00:00.000Z', // 03:00 CEST
    '2026-03-29T02:00:00.000Z', // 04:00 CEST
  ],
};

const FALL = {
  day: '2026-10-25',
  now: new Date('2026-10-15T12:00:00Z'),
  slots: [
    '2026-10-24T22:00:00.000Z', // 00:00 CEST
    '2026-10-24T23:00:00.000Z', // 01:00 CEST
    '2026-10-25T00:00:00.000Z', // 02:00 CEST
    '2026-10-25T02:00:00.000Z', // 03:00 CET
    '2026-10-25T03:00:00.000Z', // 04:00 CET
  ],
  repeatedHour: '2026-10-25T01:00:00.000Z', // 02:00 CET, the second 02:00
};

const SUNDAY_00_TO_05 = { day_of_week: 0, opens_at: '00:00', closes_at: '05:00' };

const TOKEN_OUTLIVES_BOTH_TRANSITIONS_SECONDS = 365 * 86_400;

describe('Timezone/DST suite (Europe/Warsaw)', () => {
  let database: TestDatabase;
  let app: FastifyInstance;
  let now = SPRING.now;
  let patientToken: string;

  const asPatient = () => ({ authorization: `Bearer ${patientToken}` });

  const slotStarts = async (day: string): Promise<string[]> =>
    (
      await app.inject({
        method: 'GET',
        url: `/slots?from=${day}&to=${day}`,
        headers: asPatient(),
      })
    )
      .json()
      .slots.map((slot: { start: string }) => slot.start);

  const book = (start: string): Promise<LightMyRequestResponse> =>
    app.inject({ method: 'POST', url: '/appointments', headers: asPatient(), payload: { start } });

  beforeAll(async () => {
    database = await createTestDatabase();
    app = await buildTestApp({
      databaseUrl: database.connectionString,
      now: () => now,
      jwtTtlSeconds: TOKEN_OUTLIVES_BOTH_TRANSITIONS_SECONDS,
      refreshTtlSeconds: TOKEN_OUTLIVES_BOTH_TRANSITIONS_SECONDS,
    });

    patientToken = (
      await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          email: 'dst@example.com',
          password: 'correct-horse-battery',
          full_name: 'Dst Patient',
        },
      })
    ).json().token;

    const adminToken = (
      await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: 'admin@physiobook.local', password: 'ChangeMe123!' },
      })
    ).json().token;
    const asAdmin = { authorization: `Bearer ${adminToken}` };

    await app.inject({
      method: 'PUT',
      url: '/settings',
      headers: asAdmin,
      payload: {
        timezone: 'Europe/Warsaw',
        reminder_lead_hours: 24,
        cancellation_cutoff_hours: 24,
      },
    });
    await app.inject({
      method: 'PUT',
      url: '/business-hours',
      headers: asAdmin,
      payload: { windows: [SUNDAY_00_TO_05] },
    });
  });

  beforeEach(async () => {
    await database.pool.query('TRUNCATE calendar_blocks CASCADE');
  });

  afterAll(async () => {
    await app?.close();
    await database?.drop();
  });

  describe('Slot generation', () => {
    it('Offers no slot for the missing 02:00 on spring-forward day', async () => {
      now = SPRING.now;

      expect(await slotStarts(SPRING.day)).toEqual(SPRING.slots);
    });

    it('Offers the repeated 02:00 once, at the earlier offset, on fall-back day', async () => {
      now = FALL.now;

      expect(await slotStarts(FALL.day)).toEqual(FALL.slots);
    });
  });

  describe('Booking', () => {
    it.each([
      ['spring-forward', SPRING],
      ['fall-back', FALL],
    ])('Books every offered slot of %s day as one real hour', async (_, transition) => {
      now = transition.now;

      for (const start of transition.slots) {
        const response = await book(start);

        expect(response.statusCode).toBe(201);
        expect(Date.parse(response.json().end) - Date.parse(response.json().start)).toBe(3_600_000);
      }
      expect(await slotStarts(transition.day)).toEqual([]);
    });

    it('Answers 422 SLOT_NOT_BOOKABLE for the second 02:00 on fall-back day', async () => {
      now = FALL.now;

      const response = await book(FALL.repeatedHour);

      expect(response.statusCode).toBe(422);
      expect(response.json()).toEqual({
        code: errorCodes.SLOT_NOT_BOOKABLE,
        message: expect.any(String),
      });
    });
  });

  describe('Reminders', () => {
    const sent: MailMessage[] = [];
    const mailer: Mailer = {
      send: async (message) => {
        sent.push(message);
      },
      close: () => {},
    };

    const bookedId = async (start: string): Promise<string> => (await book(start)).json().id;

    const reminderDueAt = async (appointmentId: string): Promise<Date | undefined> => {
      const { rows } = await database.pool.query<{ start_after: Date }>(
        `SELECT start_after FROM pgboss.job WHERE name = 'send-reminder' AND data->>'appointmentId' = $1`,
        [appointmentId],
      );
      return rows[0]?.start_after;
    };

    const fire = async (appointmentId: string): Promise<void> => {
      const dueAt = await reminderDueAt(appointmentId);
      await sendReminders(appointmentId, { db: database.db, mailer, now: () => dueAt! });
    };

    const mailTo = (to: string) => sent.filter((message) => message.to === to);

    beforeEach(async () => {
      sent.length = 0;
      await database.pool.query('TRUNCATE notification_log');
    });

    it.each([
      // 04:00 CEST Sunday -> 03:00 CET Saturday
      ['spring-forward', SPRING.now, '2026-03-29T02:00:00.000Z', '2026-03-28T02:00:00.000Z'],
      // 04:00 CET Sunday -> 05:00 CEST Saturday
      ['fall-back', FALL.now, '2026-10-25T03:00:00.000Z', '2026-10-24T03:00:00.000Z'],
    ])(
      'Schedules the reminder 24 real hours ahead across %s, not at the same wall-clock time',
      async (_, bookedAt, start, expectedDueAt) => {
        now = bookedAt;

        expect(await reminderDueAt(await bookedId(start))).toEqual(new Date(expectedDueAt));
      },
    );

    it.each([
      [
        'spring-forward',
        SPRING.now,
        '2026-03-29T01:00:00.000Z',
        'Sunday 29 March 2026, 03:00–04:00',
      ],
      ['fall-back', FALL.now, '2026-10-25T02:00:00.000Z', 'Sunday 25 October 2026, 03:00–04:00'],
    ])(
      'Tells the patient the practice wall-clock time of an appointment after %s',
      async (_, bookedAt, start, expectedWhen) => {
        now = bookedAt;

        await fire(await bookedId(start));

        expect(mailTo('dst@example.com').map((message) => message.text)).toEqual([
          expect.stringContaining(`${expectedWhen} (Europe/Warsaw time)`),
        ]);
      },
    );

    it('Groups the admin reminder for 01:00 CET and 03:00 CEST, back to back across the missing hour', async () => {
      now = SPRING.now;
      const first = await bookedId('2026-03-29T00:00:00.000Z');
      await bookedId('2026-03-29T01:00:00.000Z');

      await fire(first);

      expect(mailTo('admin@physiobook.local').map((message) => message.subject)).toEqual([
        'Reminder: 2 appointments starting at 01:00 on Sunday 29 March 2026',
      ]);
    });

    it('Sends separate admin reminders for 02:00 CEST and 03:00 CET, an hour apart across the repeated hour', async () => {
      now = FALL.now;
      const first = await bookedId('2026-10-25T00:00:00.000Z');
      const second = await bookedId('2026-10-25T02:00:00.000Z');

      await fire(first);
      await fire(second);

      expect(mailTo('admin@physiobook.local').map((message) => message.subject)).toEqual([
        'Reminder: 1 appointment at 02:00 on Sunday 25 October 2026',
        'Reminder: 1 appointment at 03:00 on Sunday 25 October 2026',
      ]);
    });
  });
});
