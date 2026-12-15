import type { TimeOff } from '@physiobook/shared';

import { rangeLabel } from '../../lib/practice-time';
import type { QueryView } from '../../lib/query-view';
import styles from './Dashboard.module.scss';

export interface TimeOffListProps {
  view: QueryView<TimeOff[]>;
  timezone: string;
  removing: boolean;
  onRemove: (timeOff: TimeOff) => void;
}

type ItemsProps = Omit<TimeOffListProps, 'view'> & { items: TimeOff[] };

const FailedNotice = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className={styles.alert} role="alert">
    <p>{message}</p>
    <button className={styles.secondary} type="button" onClick={onRetry}>
      Try again
    </button>
  </div>
);

const Items = ({ items, timezone, removing, onRemove }: ItemsProps) => {
  if (items.length === 0) return <p className={styles.empty}>No upcoming time off.</p>;

  return (
    <ul className={styles.timeOffList} aria-label="Upcoming time off">
      {items.map((timeOff) => {
        const label = rangeLabel(timeOff, timezone);

        return (
          <li key={timeOff.id}>
            <div>
              <time dateTime={timeOff.start}>{label}</time>
              {timeOff.note !== null && <p className={styles.muted}>{timeOff.note}</p>}
            </div>
            <button
              className={styles.secondary}
              type="button"
              aria-label={`Remove time off on ${label}`}
              disabled={removing}
              onClick={() => {
                onRemove(timeOff);
              }}
            >
              Remove
            </button>
          </li>
        );
      })}
    </ul>
  );
};

export const TimeOffList = ({ view, ...items }: TimeOffListProps) => {
  switch (view.status) {
    case 'pending':
      return <p role="status">Loading the time off…</p>;
    case 'error':
      return <FailedNotice message="The time off could not be loaded." onRetry={view.onRetry} />;
    case 'stale':
      return (
        <>
          <FailedNotice
            message="The latest time off could not be fetched. This is the list loaded earlier."
            onRetry={view.onRetry}
          />
          <Items items={view.data} {...items} />
        </>
      );
    case 'success':
      return <Items items={view.data} {...items} />;
  }
};
