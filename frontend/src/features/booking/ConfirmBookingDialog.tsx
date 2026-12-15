import type { Slot } from '@physiobook/shared';

import { ConfirmDialog } from '../../components/ConfirmDialog';
import { slotLabel } from '../../lib/practice-time';
import styles from './Booking.module.scss';

export interface ConfirmBookingDialogProps {
  slot: Slot;
  timezone: string;
  booking: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmBookingDialog = ({
  slot,
  timezone,
  booking,
  onConfirm,
  onCancel,
}: ConfirmBookingDialogProps) => (
  <ConfirmDialog
    title="Book this appointment?"
    confirmLabel="Book appointment"
    pendingLabel="Booking…"
    pending={booking}
    onConfirm={onConfirm}
    onCancel={onCancel}
  >
    <p>{slotLabel(slot, timezone)}</p>
    <p className={styles.hint}>{`Times are shown in ${timezone}.`}</p>
  </ConfirmDialog>
);
