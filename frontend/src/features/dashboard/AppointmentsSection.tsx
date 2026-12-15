import type { AdminAppointment } from '@physiobook/shared';
import { useId, useState } from 'react';

import { ConfirmDialog } from '../../components/ConfirmDialog';
import { calendarDate, slotLabel } from '../../lib/practice-time';
import { queryView } from '../../lib/query-view';
import { appointmentsQuery, defaultFilter } from './appointment-filter';
import { useAdminAppointments, useHardCancelAppointment } from './appointments-api';
import { AppointmentFilters } from './AppointmentFilters';
import { AppointmentsList } from './AppointmentsList';
import { describeCancelError } from './cancel-errors';
import styles from './Dashboard.module.scss';
import { OutcomeMessage, type Outcome } from './OutcomeMessage';

export const AppointmentsSection = ({ timezone }: { timezone: string }) => {
  const headingId = useId();
  const [filter, setFilter] = useState(() => defaultFilter(calendarDate(new Date(), timezone)));
  const [cancelling, setCancelling] = useState<AdminAppointment | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const result = appointmentsQuery(filter);
  const appointments = useAdminAppointments(result.ok ? result.query : null);
  const hardCancel = useHardCancelAppointment();

  const describe = (appointment: AdminAppointment) =>
    `${appointment.patient.full_name}, ${slotLabel(appointment, timezone)}`;

  const confirm = (appointment: AdminAppointment) => {
    hardCancel.mutate(appointment.id, {
      onSuccess: () => {
        setOutcome({
          status: 'done',
          message: `Cancelled ${describe(appointment)}. The patient is being emailed.`,
        });
      },
      onError: (error) => {
        setOutcome({ status: 'refused', message: describeCancelError(error) });
      },
      onSettled: () => {
        setCancelling(null);
      },
    });
  };

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <h2 className={styles.heading} id={headingId}>
        Appointments
      </h2>

      {outcome !== null && <OutcomeMessage outcome={outcome} />}

      <AppointmentFilters
        filter={filter}
        error={result.ok ? undefined : result.error}
        onChange={setFilter}
      />

      {result.ok && (
        <AppointmentsList
          view={queryView(appointments)}
          timezone={timezone}
          onCancel={(appointment) => {
            setOutcome(null);
            setCancelling(appointment);
          }}
        />
      )}

      {cancelling !== null && (
        <ConfirmDialog
          title="Cancel this appointment?"
          confirmLabel="Cancel appointment"
          pendingLabel="Cancelling…"
          cancelLabel="Keep it"
          pending={hardCancel.isPending}
          onConfirm={() => {
            confirm(cancelling);
          }}
          onCancel={() => {
            setCancelling(null);
          }}
        >
          <p>{describe(cancelling)}</p>
          <p>The patient will be emailed that the practice cancelled it.</p>
        </ConfirmDialog>
      )}
    </section>
  );
};
