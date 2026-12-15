import type { UpcomingAppointment } from '@physiobook/shared';
import { useId, useState } from 'react';

import { ConfirmDialog } from '../../components/ConfirmDialog';
import { slotLabel } from '../../lib/practice-time';
import { queryView } from '../../lib/query-view';
import { describeCancelError } from './cancel-errors';
import { Countdown } from './Countdown';
import { useCancelMyAppointment, useMyAppointments } from './my-appointments-api';
import styles from './MyAppointments.module.scss';
import { FailedNotice, OutcomeMessage, type Outcome } from './Notices';
import { PastList } from './PastList';
import { UpcomingList } from './UpcomingList';

export const MyAppointmentsPanel = ({ timezone }: { timezone: string }) => {
  const upcomingId = useId();
  const pastId = useId();
  const [cancelling, setCancelling] = useState<UpcomingAppointment | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const view = queryView(useMyAppointments());
  const cancel = useCancelMyAppointment();

  const confirm = (appointment: UpcomingAppointment) => {
    cancel.mutate(appointment.id, {
      onSuccess: () => {
        setOutcome({
          status: 'done',
          message: `Cancelled ${slotLabel(appointment, timezone)}.`,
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

  if (view.status === 'pending') return <p role="status">Loading your appointments…</p>;

  if (view.status === 'error') {
    return <FailedNotice message="Your appointments could not be loaded." onRetry={view.onRetry} />;
  }

  const { upcoming, past } = view.data;

  return (
    <div className={styles.sections}>
      {view.status === 'stale' && (
        <FailedNotice
          message="The latest appointments could not be fetched. This is the list loaded earlier."
          onRetry={view.onRetry}
        />
      )}

      {outcome !== null && <OutcomeMessage outcome={outcome} />}

      <Countdown upcoming={upcoming} timezone={timezone} />

      <section className={styles.panel} aria-labelledby={upcomingId}>
        <h2 className={styles.heading} id={upcomingId}>
          Upcoming
        </h2>
        <UpcomingList
          upcoming={upcoming}
          timezone={timezone}
          onCancel={(appointment) => {
            setOutcome(null);
            setCancelling(appointment);
          }}
        />
      </section>

      <section className={styles.panel} aria-labelledby={pastId}>
        <h2 className={styles.heading} id={pastId}>
          Past
        </h2>
        <PastList past={past} timezone={timezone} />
      </section>

      {cancelling !== null && (
        <ConfirmDialog
          title="Cancel this appointment?"
          confirmLabel="Cancel appointment"
          pendingLabel="Cancelling…"
          cancelLabel="Keep it"
          pending={cancel.isPending}
          onConfirm={() => {
            confirm(cancelling);
          }}
          onCancel={() => {
            setCancelling(null);
          }}
        >
          <p>{slotLabel(cancelling, timezone)}</p>
        </ConfirmDialog>
      )}
    </div>
  );
};
