import styles from './Dashboard.module.scss';

export interface FailedNoticeProps {
  message: string;
  onRetry: () => void;
}

export const FailedNotice = ({ message, onRetry }: FailedNoticeProps) => (
  <div className={styles.alert} role="alert">
    <p>{message}</p>
    <button className={styles.secondary} type="button" onClick={onRetry}>
      Try again
    </button>
  </div>
);
