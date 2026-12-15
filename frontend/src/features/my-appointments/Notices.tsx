import { useEffect, useRef } from 'react';

import styles from './MyAppointments.module.scss';

export type Outcome = { status: 'done'; message: string } | { status: 'refused'; message: string };

export const FailedNotice = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className={styles.alert} role="alert">
    <p>{message}</p>
    <button className={styles.secondary} type="button" onClick={onRetry}>
      Try again
    </button>
  </div>
);

/** Takes focus on a result: the Cancel button that caused it is usually gone by then. */
export const OutcomeMessage = ({ outcome }: { outcome: Outcome }) => {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    ref.current?.focus();
  }, [outcome]);

  return (
    <p
      ref={ref}
      className={outcome.status === 'done' ? styles.success : styles.alert}
      role={outcome.status === 'done' ? 'status' : 'alert'}
      tabIndex={-1}
    >
      {outcome.message}
    </p>
  );
};
