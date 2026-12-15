import { useId, useState } from 'react';

import { calendarDate } from '../../lib/practice-time';
import { queryView } from '../../lib/query-view';
import { appointmentsQuery, defaultFilter } from './appointment-filter';
import { useAdminAppointments } from './appointments-api';
import { AppointmentFilters } from './AppointmentFilters';
import { AppointmentsList } from './AppointmentsList';
import styles from './Dashboard.module.scss';

export const AppointmentsSection = ({ timezone }: { timezone: string }) => {
  const headingId = useId();
  const [filter, setFilter] = useState(() => defaultFilter(calendarDate(new Date(), timezone)));

  const result = appointmentsQuery(filter);
  const appointments = useAdminAppointments(result.ok ? result.query : null);

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <h2 className={styles.heading} id={headingId}>
        Appointments
      </h2>

      <AppointmentFilters
        filter={filter}
        error={result.ok ? undefined : result.error}
        onChange={setFilter}
      />

      {result.ok && <AppointmentsList view={queryView(appointments)} timezone={timezone} />}
    </section>
  );
};
