import { errorCodes, myAppointmentsResponseSchema } from '@physiobook/shared';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildTestApp } from '../../../tests/helpers/test-app.js';
import { createTestDatabase, type TestDatabase } from '../../../tests/helpers/test-db.js';

// Mondays on CET: the 09:00-13:00 Warsaw window is 08:00-12:00Z.
const BOOKED_AT = new Date('2026-11-01T09:00:00Z');
// With a 24h cutoff, slots starting before 2026-11-09T09:30Z can no longer be cancelled.
const LISTED_AT = new Date('2026-11-08T09:30:00Z');
const SESSIONS_OUTLIVE_THE_CLOCK_JUMP = 14 * 24 * 3600;

const at = (day: number, hourUtc: number) =>
  `2026-11-${String(day).padStart(2, '0')}T${String(hourUtc).padStart(2, '0')}:00:00.000Z`;

describe('GET /appointments/me', () => {
  let database: TestDatabase;
  let app: FastifyInstance;
  let now = BOOKED_AT;

  let noraToken: string;
  let olafToken: string;
  let piaToken: string;
  let adminToken: string;

  const withToken = (token?: string) =>
    token === undefined ? {} : { headers: { authorization: `Bearer ${token}` } };

  const listMine = (token?: string, query = ''): Promise<LightMyRequestResponse> =>
    app.inject({ method: 'GET', url: `/appointments/me${query}`, ...withToken(token) });

  const summaryOf = (response: LightMyRequestResponse) => {
    const { upcoming, past } = myAppointmentsResponseSchema.parse(response.json());
    return {
      upcoming: upcoming.map(({ start, status, can_cancel }) => ({ start, status, can_cancel })),
      past: past.map(({ start, status }) => ({ start, status })),
    };
  };

  const register = async (email: string, fullName: string): Promise<string> =>
    (
      await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: { email, password: 'correct-horse-battery', full_name: fullName },
      })
    ).json().token;

  const book = async (start: string, token: string): Promise<string> =>
    (
      await app.inject({
        method: 'POST',
        url: '/appointments',
        payload: { start },
        ...withToken(token),
      })
    ).json().id;

  const cancel = (id: string, token: string) =>
    app.inject({ method: 'DELETE', url: `/appointments/${id}`, ...withToken(token) });

  beforeAll(async () => {
    database = await createTestDatabase();
    app = await buildTestApp({
      databaseUrl: database.connectionString,
      now: () => now,
      jwtTtlSeconds: SESSIONS_OUTLIVE_THE_CLOCK_JUMP,
      refreshTtlSeconds: SESSIONS_OUTLIVE_THE_CLOCK_JUMP,
    });

    noraToken = await register('nora@example.com', 'Nora Patient');
    olafToken = await register('olaf@example.com', 'Olaf Patient');
    piaToken = await register('pia@example.com', 'Pia Patient');
    adminToken = (
      await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: 'admin@physiobook.local', password: 'ChangeMe123!' },
      })
    ).json().token;

    const asAdmin = withToken(adminToken);
    await app.inject({
      method: 'PUT',
      url: '/settings',
      ...asAdmin,
      payload: {
        timezone: 'Europe/Warsaw',
        reminder_lead_hours: 24,
        cancellation_cutoff_hours: 24,
      },
    });
    await app.inject({
      method: 'PUT',
      url: '/business-hours',
      ...asAdmin,
      payload: { windows: [{ day_of_week: 1, opens_at: '09:00', closes_at: '13:00' }] },
    });

    await book(at(2, 8), noraToken);
    await cancel(await book(at(2, 11), noraToken), noraToken);
    await book(at(9, 10), noraToken);
    await book(at(9, 8), noraToken);
    const cancelledByAdmin = await book(at(9, 11), noraToken);
    await app.inject({
      method: 'POST',
      url: `/admin/appointments/${cancelledByAdmin}/cancel`,
      ...asAdmin,
    });

    await book(at(2, 10), olafToken);
    await book(at(16, 9), olafToken);

    now = LISTED_AT;
  });

  afterAll(async () => {
    await app?.close();
    await database?.drop();
  });

  it('Returns the caller’s appointments grouped, upcoming soonest-first and past most-recent-first, with every status', async () => {
    const response = await listMine(noraToken);

    expect(response.statusCode).toBe(200);
    expect(summaryOf(response)).toEqual({
      upcoming: [
        { start: at(9, 8), status: 'active', can_cancel: false },
        { start: at(9, 10), status: 'active', can_cancel: true },
        { start: at(9, 11), status: 'cancelled_by_admin', can_cancel: false },
      ],
      past: [
        { start: at(2, 11), status: 'cancelled' },
        { start: at(2, 8), status: 'active' },
      ],
    });
  });

  it('Returns each upcoming appointment with its end and cancellation cutoff', async () => {
    const {
      upcoming: [first],
    } = (await listMine(noraToken)).json();

    expect(first).toEqual({
      id: expect.any(String),
      start: at(9, 8),
      end: at(9, 9),
      status: 'active',
      can_cancel: false,
      cancellable_until: at(8, 8),
    });
  });

  it('Excludes other patients’ appointments', async () => {
    expect(summaryOf(await listMine(olafToken))).toEqual({
      upcoming: [{ start: at(16, 9), status: 'active', can_cancel: true }],
      past: [{ start: at(2, 10), status: 'active' }],
    });
  });

  it('Caps past at the limit, keeping the most recent', async () => {
    const response = await listMine(noraToken, '?limit=1');

    expect(response.statusCode).toBe(200);
    expect(summaryOf(response).past).toEqual([{ start: at(2, 11), status: 'cancelled' }]);
  });

  it('Reports can_cancel exactly as the cancel endpoint enforces it', async () => {
    const insideCutoff = await book(at(9, 9), piaToken);
    const outsideCutoff = await book(at(16, 8), piaToken);

    const { upcoming } = myAppointmentsResponseSchema.parse((await listMine(piaToken)).json());
    expect(upcoming.map(({ id, can_cancel }) => [id, can_cancel])).toEqual([
      [insideCutoff, false],
      [outsideCutoff, true],
    ]);

    const refused = await cancel(insideCutoff, piaToken);
    expect(refused.statusCode).toBe(422);
    expect(refused.json().code).toBe(errorCodes.CANCELLATION_CUTOFF_PASSED);
    expect((await cancel(outsideCutoff, piaToken)).statusCode).toBe(200);
  });

  it.each([
    ['a zero limit', '?limit=0'],
    ['a limit over 100', '?limit=101'],
    ['a fractional limit', '?limit=1.5'],
    ['a non-numeric limit', '?limit=all'],
    ['an unknown parameter', '?status=active'],
  ])('Rejects %s with 400', async (_, query) => {
    const response = await listMine(noraToken, query);

    expect(response.statusCode).toBe(400);
    expect(response.json().code).toBe(errorCodes.VALIDATION_FAILED);
  });

  it('Refuses an admin with 403', async () => {
    const response = await listMine(adminToken);

    expect(response.statusCode).toBe(403);
    expect(response.json().code).toBe(errorCodes.FORBIDDEN);
  });

  it('Refuses an unauthenticated caller with 401', async () => {
    const response = await listMine();

    expect(response.statusCode).toBe(401);
    expect(response.json().code).toBe(errorCodes.UNAUTHORIZED);
  });
});
