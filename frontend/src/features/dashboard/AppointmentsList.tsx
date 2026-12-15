import type { AdminAppointment, AppointmentStatus } from '@physiobook/shared';

import { slotLabel } from '../../lib/practice-time';
import type { QueryView } from '../../lib/query-view';
import styles from './Dashboard.module.scss';

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  active: 'Active',
  cancelled: 'Cancelled by patient',
  cancelled_by_admin: 'Cancelled by practice',
};

export interface AppointmentsListProps {
  view: QueryView<AdminAppointment[]>;
  timezone: string;
  onCancel: (appointment: AdminAppointment) => void;
}

type TableProps = Omit<AppointmentsListProps, 'view'> & { appointments: AdminAppointment[] };

const FailedNotice = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className={styles.alert} role="alert">
    <p>{message}</p>
    <button className={styles.secondary} type="button" onClick={onRetry}>
      Try again
    </button>
  </div>
);

const AppointmentsTable = ({ appointments, timezone, onCancel }: TableProps) => {
  if (appointments.length === 0) {
    return <p className={styles.empty}>No appointments match these filters.</p>;
  }

  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">When</th>
          <th scope="col">Patient</th>
          <th scope="col">Status</th>
          <th scope="col">
            <span className={styles.visuallyHidden}>Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {appointments.map((appointment) => (
          <tr key={appointment.id}>
            <td>
              <time dateTime={appointment.start}>{slotLabel(appointment, timezone)}</time>
            </td>
            <td>
              {appointment.patient.full_name}
              <br />
              <span className={styles.muted}>{appointment.patient.email}</span>
            </td>
            <td>{STATUS_LABELS[appointment.status]}</td>
            <td>
              {appointment.status === 'active' && (
                <button
                  className={styles.secondary}
                  type="button"
                  aria-label={`Cancel ${appointment.patient.full_name}’s appointment on ${slotLabel(appointment, timezone)}`}
                  onClick={() => {
                    onCancel(appointment);
                  }}
                >
                  Cancel
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export const AppointmentsList = ({ view, ...table }: AppointmentsListProps) => {
  switch (view.status) {
    case 'pending':
      return <p role="status">Loading the appointments…</p>;
    case 'error':
      return (
        <FailedNotice message="The appointments could not be loaded." onRetry={view.onRetry} />
      );
    case 'stale':
      return (
        <>
          <FailedNotice
            message="The latest appointments could not be fetched. These are the ones loaded earlier."
            onRetry={view.onRetry}
          />
          <AppointmentsTable appointments={view.data} {...table} />
        </>
      );
    case 'success':
      return <AppointmentsTable appointments={view.data} {...table} />;
  }
};
