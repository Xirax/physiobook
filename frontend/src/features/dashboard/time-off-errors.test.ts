import { errorCodes } from '@physiobook/shared';
import { describe, expect, it } from 'vitest';

import { ApiError } from '../../lib/api-client';
import { conflictsOf, describeRemoveTimeOffError, describeTimeOffError } from './time-off-errors';

const conflict = {
  id: '0b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10',
  kind: 'appointment',
  start: '2026-11-02T08:00:00.000Z',
  end: '2026-11-02T09:00:00.000Z',
} as const;

const overlap = () => {
  const body = { code: errorCodes.TIME_OFF_CONFLICT, message: 'Overlap', conflicts: [conflict] };

  return new ApiError(409, body, body);
};

describe('describeTimeOffError', () => {
  it.each([
    [overlap(), 'overlaps what is listed below'],
    [new ApiError(422, { code: errorCodes.TIME_OFF_IN_PAST, message: 'Past' }), 'already over'],
    [new ApiError(500, { code: errorCodes.INTERNAL_ERROR, message: 'Boom' }), 'on our end'],
    [new TypeError('Failed to fetch'), 'could not reach the server'],
  ])('Explains %s', (error, expected) => {
    expect(describeTimeOffError(error)).toContain(expected);
  });
});

describe('conflictsOf', () => {
  it('Reads the overlapping blocks off a 409', () => {
    expect(conflictsOf(overlap())).toEqual([conflict]);
  });

  it('Finds none on any other refusal', () => {
    expect(
      conflictsOf(new ApiError(422, { code: errorCodes.TIME_OFF_IN_PAST, message: 'Past' })),
    ).toEqual([]);
  });

  it('Finds none when a 409 body does not match the contract', () => {
    const body = { code: errorCodes.TIME_OFF_CONFLICT, message: 'Overlap' };

    expect(conflictsOf(new ApiError(409, body, body))).toEqual([]);
  });
});

describe('describeRemoveTimeOffError', () => {
  it.each([
    [new ApiError(409, { code: errorCodes.ALREADY_CANCELLED, message: 'Gone' }), 'already removed'],
    [new ApiError(422, { code: errorCodes.TIME_OFF_IN_PAST, message: 'Over' }), 'already over'],
    [new ApiError(404, { code: errorCodes.NOT_FOUND, message: 'Missing' }), 'no longer exists'],
    [new ApiError(500, { code: errorCodes.INTERNAL_ERROR, message: 'Boom' }), 'on our end'],
    [new TypeError('Failed to fetch'), 'could not reach the server'],
  ])('Explains %s', (error, expected) => {
    expect(describeRemoveTimeOffError(error)).toContain(expected);
  });
});
