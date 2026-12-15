import type { UpcomingAppointment } from '@physiobook/shared';

const SECOND_MS = 1000;
const MINUTE_S = 60;
const HOUR_S = 3600;
const DAY_S = 86_400;

/** The list arrives sorted soonest first and holds cancelled rows, so the first live one still ahead wins. */
export function nearestUpcoming(
  upcoming: readonly UpcomingAppointment[],
  now: Date,
): UpcomingAppointment | undefined {
  return upcoming.find(
    (appointment) =>
      appointment.status === 'active' && Date.parse(appointment.start) > now.getTime(),
  );
}

/**
 * The next instant the server would answer differently: an appointment starts
 * and moves to past, or a cancellable one reaches its cutoff.
 */
export function nextListChange(
  upcoming: readonly UpcomingAppointment[],
  now: number,
): number | undefined {
  const changes = upcoming
    .flatMap((appointment) => [
      appointment.start,
      ...(appointment.can_cancel ? [appointment.cancellable_until] : []),
    ])
    .map((instant) => Date.parse(instant))
    .filter((instant) => instant > now);

  return changes.length === 0 ? undefined : Math.min(...changes);
}

const unit = (count: number, name: string) => `${count} ${name}${count === 1 ? '' : 's'}`;

/** The two largest units that matter at this distance: "2 days 3 hours", "12 minutes 5 seconds". */
export function formatCountdown(remainingMs: number): string {
  const total = Math.max(0, Math.floor(remainingMs / SECOND_MS));
  const days = Math.floor(total / DAY_S);
  const hours = Math.floor((total % DAY_S) / HOUR_S);
  const minutes = Math.floor((total % HOUR_S) / MINUTE_S);
  const seconds = total % MINUTE_S;

  if (days > 0) return `${unit(days, 'day')} ${unit(hours, 'hour')}`;
  if (hours > 0) return `${unit(hours, 'hour')} ${unit(minutes, 'minute')}`;

  return `${unit(minutes, 'minute')} ${unit(seconds, 'second')}`;
}
