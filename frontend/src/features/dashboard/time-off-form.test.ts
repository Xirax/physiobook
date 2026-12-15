import { TIME_OFF_NOTE_MAX_LENGTH } from '@physiobook/shared';
import { describe, expect, it } from 'vitest';

import { timeOffFormSchema, timeOffRequest, type TimeOffFormValues } from './time-off-form';

const WARSAW = 'Europe/Warsaw';

const values = (overrides: Partial<TimeOffFormValues> = {}): TimeOffFormValues => ({
  start: '2026-11-02T09:00',
  end: '2026-11-02T12:30',
  note: '',
  ...overrides,
});

const errorsOf = (form: TimeOffFormValues) =>
  Object.fromEntries(
    (timeOffFormSchema(WARSAW).safeParse(form).error?.issues ?? []).map(({ path, message }) => [
      path[0],
      message,
    ]),
  );

describe('timeOffRequest', () => {
  it('Reads both times on the practice clock and sends them as UTC', () => {
    expect(timeOffRequest(values(), WARSAW)).toEqual({
      start: '2026-11-02T08:00:00.000Z',
      end: '2026-11-02T11:30:00.000Z',
    });
  });

  it('Sends a trimmed note, and leaves out a blank one', () => {
    expect(timeOffRequest(values({ note: '  Dentist ' }), WARSAW).note).toBe('Dentist');
    expect(timeOffRequest(values({ note: '   ' }), WARSAW)).not.toHaveProperty('note');
  });
});

describe('timeOffFormSchema', () => {
  it('Accepts a range that ends after it starts', () => {
    expect(errorsOf(values())).toEqual({});
  });

  it('Asks for both times', () => {
    expect(errorsOf(values({ start: '', end: '' }))).toEqual({
      start: 'Enter when the time off starts',
      end: 'Enter when the time off ends',
    });
  });

  it('Refuses a time the clocks skip', () => {
    expect(errorsOf(values({ start: '2026-03-29T02:30', end: '2026-03-29T05:00' }))).toEqual({
      start: 'That time does not exist in Europe/Warsaw: the clocks go forward',
    });
  });

  it('Refuses a range that does not end after it starts', () => {
    expect(errorsOf(values({ end: '2026-11-02T09:00' }))).toEqual({
      end: 'Time off must end after it starts',
    });
  });

  it('Refuses a note over the limit', () => {
    expect(errorsOf(values({ note: 'x'.repeat(TIME_OFF_NOTE_MAX_LENGTH + 1) }))).toEqual({
      note: `Note must be at most ${String(TIME_OFF_NOTE_MAX_LENGTH)} characters`,
    });
  });
});
