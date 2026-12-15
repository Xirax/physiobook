import type { AppointmentStatus } from '@physiobook/shared';

import styles from './MyAppointments.module.scss';

const LABELS: Record<Exclude<AppointmentStatus, 'active'>, string> = {
  cancelled: 'Cancelled',
  cancelled_by_admin: 'Cancelled by the practice',
};

export const StatusTag = ({ status }: { status: AppointmentStatus }) =>
  status === 'active' ? null : <span className={styles.tag}>{LABELS[status]}</span>;
