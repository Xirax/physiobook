import { usePracticeSettings } from '../features/availability/availability-api';
import { MyAppointmentsPanel } from '../features/my-appointments/MyAppointmentsPanel';
import { FailedNotice } from '../features/my-appointments/Notices';
import { queryView } from '../lib/query-view';
import styles from './Page.module.scss';

export const MyAppointments = () => {
  const settings = queryView(usePracticeSettings());

  return (
    <main className={styles.page}>
      <h1>Your appointments</h1>

      {settings.status === 'pending' && <p role="status">Loading the practice settings…</p>}

      {settings.status === 'error' && (
        <FailedNotice
          message="The practice settings could not be loaded."
          onRetry={settings.onRetry}
        />
      )}

      {(settings.status === 'success' || settings.status === 'stale') && (
        <>
          <p className={styles.lead}>{`Times are shown in ${settings.data.timezone}.`}</p>
          <MyAppointmentsPanel timezone={settings.data.timezone} />
        </>
      )}
    </main>
  );
};
