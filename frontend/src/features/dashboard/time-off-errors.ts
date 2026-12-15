import { errorCodes, timeOffConflictResponseSchema } from '@physiobook/shared';
import type { BlockConflict } from '@physiobook/shared';

import { ApiError } from '../../lib/api-client';

const BY_CODE: Record<string, string> = {
  [errorCodes.TIME_OFF_CONFLICT]:
    'That time overlaps what is listed below. Pick another range, or cancel those first.',
  [errorCodes.TIME_OFF_IN_PAST]:
    'That time off is already over. Pick a range that ends in the future.',
  [errorCodes.VALIDATION_FAILED]: 'Check the highlighted fields.',
};

export function describeTimeOffError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'We could not reach the server. Nothing was booked — try again.';
  }

  return BY_CODE[error.code] ?? 'Something went wrong on our end. Nothing was booked — try again.';
}

export function conflictsOf(error: unknown): BlockConflict[] {
  if (!(error instanceof ApiError) || error.code !== errorCodes.TIME_OFF_CONFLICT) return [];

  return timeOffConflictResponseSchema.safeParse(error.body).data?.conflicts ?? [];
}

const REMOVE_BY_CODE: Record<string, string> = {
  [errorCodes.ALREADY_CANCELLED]:
    'That time off was already removed. The list is up to date again.',
  [errorCodes.TIME_OFF_IN_PAST]: 'That time off is already over, so it can no longer be removed.',
  [errorCodes.NOT_FOUND]: 'That time off no longer exists. The list is up to date again.',
};

export function describeRemoveTimeOffError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'We could not reach the server. Nothing was removed — try again.';
  }

  return (
    REMOVE_BY_CODE[error.code] ??
    'Something went wrong on our end. Nothing was removed — try again.'
  );
}
