import type { UpcomingAppointment } from '@physiobook/shared';

import { slotLabel } from '../../lib/practice-time';
import { useNow } from '../../lib/useNow';
import { formatCountdown, nearestUpcoming } from './next-appointment';
import styles from './MyAppointments.module.scss';

const TICK_MS = 1000;

export interface CountdownProps {
  upcoming: readonly UpcomingAppointment[];
  timezone: string;
}

export const Countdown = ({ upcoming, timezone }: CountdownProps) => {
  const now = useNow(TICK_MS);
  const next = nearestUpcoming(upcoming, now);

  if (next === undefined) return null;

  return (
    <section className={styles.countdown} aria-label="Next appointment">
      <p className={styles.countdownLabel}>Your next appointment is in</p>
      <p className={styles.countdownValue} role="timer">
        {formatCountdown(Date.parse(next.start) - now.getTime())}
      </p>
      <p className={styles.muted}>
        <time dateTime={next.start}>{slotLabel(next, timezone)}</time>
      </p>
    </section>
  );
};
