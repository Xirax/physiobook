import { usePracticeSettings } from '../../features/availability/availability-api';
import { AppointmentsSection } from '../../features/dashboard/AppointmentsSection';
import styles from '../../features/dashboard/Dashboard.module.scss';
import { TimeOffSection } from '../../features/dashboard/TimeOffSection';
import { WorkloadSection } from '../../features/dashboard/WorkloadSection';
import { queryView } from '../../lib/query-view';
import pageStyles from '../Page.module.scss';

const Dashboard = ({ timezone }: { timezone: string }) => (
  <>
    <p className={pageStyles.lead}>{`Times are shown in ${timezone}.`}</p>
    <div className={styles.sections}>
      <AppointmentsSection timezone={timezone} />
      <WorkloadSection timezone={timezone} />
      <TimeOffSection timezone={timezone} />
    </div>
  </>
);

export const AdminHome = () => {
  const settings = queryView(usePracticeSettings());

  return (
    <main className={pageStyles.page}>
      <h1>Practice admin</h1>

      {settings.status === 'pending' && <p role="status">Loading the practice settings…</p>}

      {settings.status === 'error' && (
        <div className={styles.alert} role="alert">
          <p>The practice settings could not be loaded.</p>
          <button className={styles.secondary} type="button" onClick={settings.onRetry}>
            Try again
          </button>
        </div>
      )}

      {(settings.status === 'success' || settings.status === 'stale') && (
        <Dashboard timezone={settings.data.timezone} />
      )}
    </main>
  );
};
