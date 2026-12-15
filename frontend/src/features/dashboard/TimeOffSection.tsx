import type { BlockConflict, TimeOff } from '@physiobook/shared';
import { useId, useState } from 'react';

import { rangeLabel } from '../../lib/practice-time';
import styles from './Dashboard.module.scss';
import { useBookTimeOff } from './time-off-api';
import { conflictsOf } from './time-off-errors';
import { timeOffRequest, type TimeOffFormValues } from './time-off-form';
import { TimeOffForm } from './TimeOffForm';

export const TimeOffSection = ({ timezone }: { timezone: string }) => {
  const headingId = useId();
  const book = useBookTimeOff();
  const [conflicts, setConflicts] = useState<BlockConflict[]>([]);
  const [booked, setBooked] = useState<TimeOff[]>([]);

  const onSubmit = async (values: TimeOffFormValues) => {
    setConflicts([]);

    try {
      const timeOff = await book.mutateAsync(timeOffRequest(values, timezone));
      setBooked((previous) => [...previous, timeOff]);
    } catch (error) {
      setConflicts(conflictsOf(error));
      throw error;
    }
  };

  const latest = booked.at(-1);

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <h2 className={styles.heading} id={headingId}>
        Time off
      </h2>
      <p className={styles.muted}>{`Enter times on the practice clock (${timezone}).`}</p>

      {latest !== undefined && (
        <p className={styles.success} role="status">
          {`Time off booked: ${rangeLabel(latest, timezone)}.`}
        </p>
      )}

      {/* Remounted after each booking, so the form starts empty again. */}
      <TimeOffForm
        key={booked.length}
        timezone={timezone}
        conflicts={conflicts}
        onSubmit={onSubmit}
      />
    </section>
  );
};
