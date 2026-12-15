import type { UpcomingAppointment } from '@physiobook/shared';
import { useId } from 'react';
import { Link } from 'react-router';

import { instantLabel, slotLabel } from '../../lib/practice-time';
import { paths } from '../../routes/paths';
import styles from './MyAppointments.module.scss';
import { StatusTag } from './StatusTag';

export interface UpcomingListProps {
  upcoming: readonly UpcomingAppointment[];
  timezone: string;
  onCancel: (appointment: UpcomingAppointment) => void;
}

type RowProps = Omit<UpcomingListProps, 'upcoming'> & { appointment: UpcomingAppointment };

const UpcomingRow = ({ appointment, timezone, onCancel }: RowProps) => {
  const reasonId = useId();
  const when = slotLabel(appointment, timezone);
  const locked = appointment.status === 'active' && !appointment.can_cancel;

  return (
    <li className={styles.row}>
      <div>
        <time dateTime={appointment.start}>{when}</time> <StatusTag status={appointment.status} />
        {locked && (
          <p className={styles.muted} id={reasonId}>
            {`Too close to cancel online — cancelling closed on ${instantLabel(appointment.cancellable_until, timezone)}.`}
          </p>
        )}
      </div>
      {appointment.status === 'active' && (
        <button
          className={styles.secondary}
          type="button"
          disabled={locked}
          aria-describedby={locked ? reasonId : undefined}
          aria-label={`Cancel appointment on ${when}`}
          onClick={() => {
            onCancel(appointment);
          }}
        >
          Cancel
        </button>
      )}
    </li>
  );
};

export const UpcomingList = ({ upcoming, ...row }: UpcomingListProps) =>
  upcoming.length === 0 ? (
    <p className={styles.empty}>
      {'No upcoming appointments. '}
      <Link to={paths.book}>Book an appointment</Link>
    </p>
  ) : (
    <ul className={styles.list}>
      {upcoming.map((appointment) => (
        <UpcomingRow key={appointment.id} appointment={appointment} {...row} />
      ))}
    </ul>
  );
