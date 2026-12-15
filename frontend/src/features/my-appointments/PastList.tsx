import type { Appointment } from '@physiobook/shared';

import { slotLabel } from '../../lib/practice-time';
import styles from './MyAppointments.module.scss';
import { StatusTag } from './StatusTag';

export interface PastListProps {
  past: readonly Appointment[];
  timezone: string;
}

export const PastList = ({ past, timezone }: PastListProps) =>
  past.length === 0 ? (
    <p className={styles.empty}>No past appointments.</p>
  ) : (
    <ul className={styles.list}>
      {past.map((appointment) => (
        <li key={appointment.id} className={styles.row}>
          <div>
            <time dateTime={appointment.start}>{slotLabel(appointment, timezone)}</time>{' '}
            <StatusTag status={appointment.status} />
          </div>
        </li>
      ))}
    </ul>
  );
