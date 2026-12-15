import type { AdminAppointmentsStatusFilter } from '@physiobook/shared';
import { useId } from 'react';

import type { AppointmentFilter } from './appointment-filter';
import styles from './Dashboard.module.scss';

const STATUS_OPTIONS: { value: AdminAppointmentsStatusFilter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'cancelled', label: 'Cancelled by patient' },
  { value: 'cancelled_by_admin', label: 'Cancelled by practice' },
  { value: 'any', label: 'Any status' },
];

export interface AppointmentFiltersProps {
  filter: AppointmentFilter;
  error: string | undefined;
  onChange: (filter: AppointmentFilter) => void;
}

export const AppointmentFilters = ({ filter, error, onChange }: AppointmentFiltersProps) => {
  const errorId = useId();
  const invalid = error !== undefined;

  const set = (change: Partial<AppointmentFilter>) => {
    onChange({ ...filter, ...change });
  };

  return (
    <div className={styles.filters}>
      <fieldset>
        <legend>Show</legend>
        <label>
          <input
            type="radio"
            name="appointments-view"
            checked={filter.view === 'upcoming'}
            onChange={() => {
              set({ view: 'upcoming' });
            }}
          />{' '}
          Upcoming
        </label>
        <label>
          <input
            type="radio"
            name="appointments-view"
            checked={filter.view === 'range'}
            onChange={() => {
              set({ view: 'range' });
            }}
          />{' '}
          Date range
        </label>
      </fieldset>

      {filter.view === 'range' && (
        <>
          <label className={styles.field}>
            From
            <input
              type="date"
              value={filter.from}
              aria-invalid={invalid}
              aria-describedby={invalid ? errorId : undefined}
              onChange={(event) => {
                set({ from: event.target.value });
              }}
            />
          </label>
          <label className={styles.field}>
            To
            <input
              type="date"
              value={filter.to}
              aria-invalid={invalid}
              aria-describedby={invalid ? errorId : undefined}
              onChange={(event) => {
                set({ to: event.target.value });
              }}
            />
          </label>
        </>
      )}

      <label className={styles.field}>
        Status
        <select
          value={filter.status}
          onChange={(event) => {
            set({ status: event.target.value as AdminAppointmentsStatusFilter });
          }}
        >
          {STATUS_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {invalid && (
        <p className={styles.error} id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
