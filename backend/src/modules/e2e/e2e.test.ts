import { randomUUID } from 'node:crypto';

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { buildTestApp } from '../../../tests/helpers/test-app.js';
import { createTestDatabase, type TestDatabase } from '../../../tests/helpers/test-db.js';
import { QUEUES } from '../../jobs/boss.js';

const TOMORROW = () => new Date(Date.now() + 86_400_000);

describe('POST /e2e/reminders/:id/fire', () => {
  let database: TestDatabase;
  let hooked: FastifyInstance;
  let unhooked: FastifyInstance;

  const scheduleReminder = (appointmentId: string, app = hooked) =>
    app.jobs.send(QUEUES.sendReminder, { appointmentId }, { startAfter: TOMORROW() });

  const fire = (appointmentId: string, app = hooked) =>
    app.inject({ method: 'POST', url: `/e2e/reminders/${appointmentId}/fire` });

  const startAfterOf = async (jobId: string | null): Promise<Date> => {
    const { rows } = await database.pool.query<{ start_after: Date }>(
      'SELECT start_after FROM pgboss.job WHERE id = $1',
      [jobId],
    );

    return rows[0]!.start_after;
  };

  beforeAll(async () => {
    database = await createTestDatabase();
    hooked = await buildTestApp({ databaseUrl: database.connectionString, e2eHooks: true });
    unhooked = await buildTestApp({ databaseUrl: database.connectionString });
  });

  beforeEach(async () => {
    await database.pool.query('DELETE FROM pgboss.job');
  });

  afterAll(async () => {
    await hooked?.close();
    await unhooked?.close();
    await database?.drop();
  });

  it('Makes the queued reminder of that appointment due now', async () => {
    const appointmentId = randomUUID();
    const jobId = await scheduleReminder(appointmentId);

    const response = await fire(appointmentId);

    expect(response.statusCode).toBe(204);
    expect((await startAfterOf(jobId)).getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('Leaves the reminders of other appointments where they were', async () => {
    const otherJobId = await scheduleReminder(randomUUID());
    const scheduledFor = await startAfterOf(otherJobId);
    const appointmentId = randomUUID();
    await scheduleReminder(appointmentId);

    await fire(appointmentId);

    expect(await startAfterOf(otherJobId)).toEqual(scheduledFor);
  });

  it('Answers 404 when no reminder is queued for the appointment', async () => {
    const response = await fire(randomUUID());

    expect(response.statusCode).toBe(404);
    expect(response.json().code).toBe('NOT_FOUND');
  });

  it('Answers 400 for an id that is not a uuid', async () => {
    expect((await fire('not-a-uuid')).statusCode).toBe(400);
  });

  it('Leaves app.jobs without a way to fast-forward, flag or not', () => {
    expect(hooked.jobs).not.toHaveProperty('runNow');
    expect(unhooked.jobs).not.toHaveProperty('runNow');
  });

  it('Does not exist without E2E_HOOKS', async () => {
    const appointmentId = randomUUID();
    const jobId = await scheduleReminder(appointmentId, unhooked);
    const scheduledFor = await startAfterOf(jobId);

    expect((await fire(appointmentId, unhooked)).statusCode).toBe(404);
    expect(await startAfterOf(jobId)).toEqual(scheduledFor);
  });
});
