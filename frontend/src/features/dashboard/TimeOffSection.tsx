import type { BlockConflict, TimeOff } from '@physiobook/shared';
import { useId, useState } from 'react';

import { rangeLabel } from '../../lib/practice-time';
import { queryView } from '../../lib/query-view';
import styles from './Dashboard.module.scss';
import { OutcomeMessage, type Outcome } from './OutcomeMessage';
import { useBookTimeOff, useRemoveTimeOff, useTimeOffList } from './time-off-api';
import { conflictsOf, describeRemoveTimeOffError } from './time-off-errors';
import { timeOffRequest, type TimeOffFormValues } from './time-off-form';
import { TimeOffForm } from './TimeOffForm';
import { TimeOffList } from './TimeOffList';

export const TimeOffSection = ({ timezone }: { timezone: string }) => {
  const headingId = useId();
  const list = useTimeOffList();
  const book = useBookTimeOff();
  const remove = useRemoveTimeOff();
  const [conflicts, setConflicts] = useState<BlockConflict[]>([]);
  const [bookings, setBookings] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const onSubmit = async (values: TimeOffFormValues) => {
    setConflicts([]);
    setOutcome(null);

    try {
      const timeOff = await book.mutateAsync(timeOffRequest(values, timezone));
      setOutcome({ status: 'done', message: `Time off booked: ${rangeLabel(timeOff, timezone)}.` });
      setBookings((count) => count + 1);
    } catch (error) {
      setConflicts(conflictsOf(error));
      throw error;
    }
  };

  const onRemove = (timeOff: TimeOff) => {
    setOutcome(null);
    remove.mutate(timeOff.id, {
      onSuccess: () => {
        setOutcome({
          status: 'done',
          message: `Time off removed: ${rangeLabel(timeOff, timezone)}. Those hours are bookable again.`,
        });
      },
      onError: (error) => {
        setOutcome({ status: 'refused', message: describeRemoveTimeOffError(error) });
      },
    });
  };

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <h2 className={styles.heading} id={headingId}>
        Time off
      </h2>
      <p className={styles.muted}>{`Enter times on the practice clock (${timezone}).`}</p>

      {outcome !== null && <OutcomeMessage outcome={outcome} />}

      {/* Remounted after each booking, so the form starts empty again. */}
      <TimeOffForm key={bookings} timezone={timezone} conflicts={conflicts} onSubmit={onSubmit} />

      <h3 className={styles.subheading}>Upcoming</h3>
      <TimeOffList
        view={queryView(list)}
        timezone={timezone}
        removing={remove.isPending}
        onRemove={onRemove}
      />
    </section>
  );
};
