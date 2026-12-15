import { errorCodes } from '@physiobook/shared';

import { ApiError } from '../../lib/api-client';

const BY_CODE: Record<string, string> = {
  [errorCodes.CANCELLATION_CUTOFF_PASSED]:
    'That appointment is now too close to cancel online. Please contact the practice.',
  [errorCodes.APPOINTMENT_ALREADY_STARTED]:
    'That appointment has already started, so it can no longer be cancelled.',
  [errorCodes.ALREADY_CANCELLED]: 'That appointment was already cancelled.',
  [errorCodes.NOT_FOUND]: 'That appointment no longer exists.',
};

export function describeCancelError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'We could not reach the server. Nothing was cancelled — try again.';
  }

  return (
    BY_CODE[error.code] ?? 'Something went wrong on our end. Nothing was cancelled — try again.'
  );
}
