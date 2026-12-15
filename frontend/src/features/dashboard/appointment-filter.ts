import { adminAppointmentsQuerySchema } from '@physiobook/shared';
import type { AdminAppointmentsQuery, AdminAppointmentsStatusFilter } from '@physiobook/shared';

import { addDays } from '../../lib/practice-time';

export const DEFAULT_RANGE_DAYS = 30;

export interface AppointmentFilter {
  view: 'upcoming' | 'range';
  from: string;
  to: string;
  status: AdminAppointmentsStatusFilter;
}

export type FilterResult =
  { ok: true; query: AdminAppointmentsQuery } | { ok: false; error: string };

/** Upcoming active appointments, with the range fields preset to the last 30 days. */
export function defaultFilter(today: string): AppointmentFilter {
  return {
    view: 'upcoming',
    from: addDays(today, 1 - DEFAULT_RANGE_DAYS),
    to: today,
    status: 'active',
  };
}

export function appointmentsQuery({ view, from, to, status }: AppointmentFilter): FilterResult {
  const parsed = adminAppointmentsQuerySchema.safeParse(
    view === 'upcoming' ? { status } : { from, to, status },
  );

  if (parsed.success) return { ok: true, query: parsed.data };

  return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the date range' };
}
