import type { WorkloadGranularity } from '@physiobook/shared';
import { useId, useState } from 'react';

import { calendarDate, dateRangeLabel } from '../../lib/practice-time';
import { queryView } from '../../lib/query-view';
import styles from './Dashboard.module.scss';
import { useWorkload } from './workload-api';
import { WorkloadChart } from './WorkloadChart';
import { workloadRange } from './workload-range';

const GRANULARITIES: { value: WorkloadGranularity; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
];

export const WorkloadSection = ({ timezone }: { timezone: string }) => {
  const headingId = useId();
  const [granularity, setGranularity] = useState<WorkloadGranularity>('day');

  const range = workloadRange(calendarDate(new Date(), timezone), granularity);
  const view = queryView(useWorkload(range));

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <h2 className={styles.heading} id={headingId}>
        Workload
      </h2>
      <p className={styles.muted}>
        {`${dateRangeLabel(range.from, range.to)}. Counts are one-hour slots.`}
      </p>

      <fieldset className={styles.toggle}>
        <legend>Group by</legend>
        {GRANULARITIES.map(({ value, label }) => (
          <label key={value}>
            <input
              type="radio"
              name="workload-granularity"
              checked={granularity === value}
              onChange={() => {
                setGranularity(value);
              }}
            />{' '}
            {label}
          </label>
        ))}
      </fieldset>

      {view.status === 'pending' && <p role="status">Loading the workload…</p>}

      {(view.status === 'error' || view.status === 'stale') && (
        <div className={styles.alert} role="alert">
          <p>
            {view.status === 'error'
              ? 'The workload could not be loaded.'
              : 'The latest workload could not be fetched. This is the one loaded earlier.'}
          </p>
          <button className={styles.secondary} type="button" onClick={view.onRetry}>
            Try again
          </button>
        </div>
      )}

      {(view.status === 'success' || view.status === 'stale') && (
        <WorkloadChart periods={view.data} granularity={granularity} />
      )}
    </section>
  );
};
