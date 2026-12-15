import { useEffect, useRef } from 'react';

import styles from './Dashboard.module.scss';

export type Outcome = { status: 'done'; message: string } | { status: 'refused'; message: string };

/**
 * Takes focus when it reports a result: the control that caused it is usually
 * gone by then (a cancelled row, a removed item, a reset form), and focus left
 * on a removed element falls back to the top of the page.
 */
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
