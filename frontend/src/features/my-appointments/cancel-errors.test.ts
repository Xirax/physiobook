import { errorCodes } from '@physiobook/shared';
import { describe, expect, it } from 'vitest';

import { ApiError } from '../../lib/api-client';
import { describeCancelError } from './cancel-errors';

const refusal = (status: number, code: string) => new ApiError(status, { code, message: code });

describe('describeCancelError', () => {
  it.each([
    [refusal(422, errorCodes.CANCELLATION_CUTOFF_PASSED), 'too close to cancel'],
    [refusal(422, errorCodes.APPOINTMENT_ALREADY_STARTED), 'already started'],
    [refusal(409, errorCodes.ALREADY_CANCELLED), 'already cancelled'],
    [refusal(404, errorCodes.NOT_FOUND), 'no longer exists'],
    [refusal(500, errorCodes.INTERNAL_ERROR), 'Something went wrong on our end'],
    [new TypeError('Failed to fetch'), 'could not reach the server'],
  ])('Explains %s', (error, expected) => {
    expect(describeCancelError(error)).toContain(expected);
  });
});
