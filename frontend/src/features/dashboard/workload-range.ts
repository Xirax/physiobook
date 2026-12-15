import type { WorkloadGranularity, WorkloadQuery } from '@physiobook/shared';

import { addDays } from '../../lib/practice-time';

export const WORKLOAD_DAYS = 14;
export const WORKLOAD_WEEKS = 12;

const mondayOf = (date: string): string => addDays(date, -((new Date(date).getUTCDay() + 6) % 7));

/** The next 14 days, or the 12 ISO weeks from this one, so no edge week is clipped. */
export function workloadRange(today: string, granularity: WorkloadGranularity): WorkloadQuery {
  const from = granularity === 'day' ? today : mondayOf(today);
  const days = granularity === 'day' ? WORKLOAD_DAYS : WORKLOAD_WEEKS * 7;

  return { from, to: addDays(from, days - 1), granularity };
}

const dayLabel = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

const weekLabel = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
});

/** A period is a calendar date, so it is formatted in UTC and no timezone moves it. */
export function periodLabel(period: string, granularity: WorkloadGranularity): string {
  return granularity === 'day'
    ? dayLabel.format(Date.parse(period))
    : `Week of ${weekLabel.format(Date.parse(period))}`;
}
