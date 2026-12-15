import type { BlockConflict } from '@physiobook/shared';

import { TextField } from '../../components/TextField';
import { rangeLabel } from '../../lib/practice-time';
import { useZodForm } from '../../lib/useZodForm';
import styles from './Dashboard.module.scss';
import { emptyTimeOff, timeOffFormSchema, type TimeOffFormValues } from './time-off-form';
import { describeTimeOffError } from './time-off-errors';

const KIND_LABELS: Record<BlockConflict['kind'], string> = {
  appointment: 'Appointment',
  time_off: 'Time off',
};

export interface TimeOffFormProps {
  timezone: string;
  conflicts: BlockConflict[];
  onSubmit: (values: TimeOffFormValues) => Promise<void>;
}

export const TimeOffForm = ({ timezone, conflicts, onSubmit }: TimeOffFormProps) => {
  const { fieldProps, formError, pending, handleSubmit } = useZodForm({
    schema: timeOffFormSchema(timezone),
    initialValues: emptyTimeOff,
    onSubmit,
    describeError: describeTimeOffError,
  });

  return (
    <form className={styles.form} aria-label="Book time off" noValidate onSubmit={handleSubmit}>
      {formError !== null && (
        <div className={styles.alert} role="alert">
          <p>{formError}</p>
          {conflicts.length > 0 && (
            <ul aria-label="Overlapping bookings">
              {conflicts.map((conflict) => (
                <li key={conflict.id}>
                  {`${KIND_LABELS[conflict.kind]}: ${rangeLabel(conflict, timezone)}`}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className={styles.formRow}>
        <TextField label="Starts" type="datetime-local" {...fieldProps('start')} />
        <TextField label="Ends" type="datetime-local" {...fieldProps('end')} />
      </div>

      <TextField label="Note" hint="Optional" required={false} {...fieldProps('note')} />

      <div>
        <button className={styles.primary} type="submit" disabled={pending}>
          {pending ? 'Booking…' : 'Book time off'}
        </button>
      </div>
    </form>
  );
};
