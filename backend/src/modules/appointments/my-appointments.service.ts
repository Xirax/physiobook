import { appointments, calendarBlocks, type Database } from '@physiobook/db';
import type {
  Appointment,
  MyAppointmentsQuery,
  MyAppointmentsResponse,
  UpcomingAppointment,
} from '@physiobook/shared';
import { and, asc, desc, eq, gt, lte, type SQL } from 'drizzle-orm';

import { periodEnd, periodStart } from '../../lib/period.js';
import { getSettings } from '../settings/settings.service.js';

export interface MyAppointmentsDependencies {
  db: Database;
  now: () => Date;
}

const HOUR_MS = 3_600_000;

interface AppointmentRow {
  id: string;
  start: Date;
  end: Date;
  status: Appointment['status'];
}

function selectOwn(db: Database, userId: string, startsWhen: SQL) {
  return db
    .select({
      id: appointments.id,
      start: periodStart,
      end: periodEnd,
      status: calendarBlocks.status,
    })
    .from(appointments)
    .innerJoin(calendarBlocks, eq(calendarBlocks.id, appointments.blockId))
    .where(and(eq(appointments.userId, userId), startsWhen))
    .$dynamic();
}

const toAppointment = (row: AppointmentRow): Appointment => ({
  id: row.id,
  start: row.start.toISOString(),
  end: row.end.toISOString(),
  status: row.status,
});

// Must agree with cancelAppointment (3.4), which accepts start >= now + cutoff.
function withCancellation(
  row: AppointmentRow,
  now: Date,
  cutoffHours: number,
): UpcomingAppointment {
  const cancellableUntil = new Date(row.start.getTime() - cutoffHours * HOUR_MS);

  return {
    ...toAppointment(row),
    can_cancel: row.status === 'active' && now <= cancellableUntil,
    cancellable_until: cancellableUntil.toISOString(),
  };
}

export async function listMyAppointments(
  userId: string,
  { limit }: MyAppointmentsQuery,
  { db, now }: MyAppointmentsDependencies,
): Promise<MyAppointmentsResponse> {
  const listedAt = now();

  const [{ cancellation_cutoff_hours: cutoffHours }, upcoming, past] = await Promise.all([
    getSettings({ db }),
    selectOwn(db, userId, gt(periodStart, listedAt)).orderBy(
      asc(periodStart),
      asc(appointments.id),
    ),
    selectOwn(db, userId, lte(periodStart, listedAt))
      .orderBy(desc(periodStart), desc(appointments.id))
      .limit(limit),
  ]);

  return {
    upcoming: upcoming.map((row) => withCancellation(row, listedAt, cutoffHours)),
    past: past.map(toAppointment),
  };
}
