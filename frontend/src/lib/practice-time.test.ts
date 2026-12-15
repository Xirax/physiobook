import { describe, expect, it } from 'vitest';

import {
  addDays,
  calendarDate,
  dateRangeLabel,
  dayRange,
  groupSlotsByDay,
  instantLabel,
  practiceInstant,
  rangeLabel,
  slotLabel,
} from './practice-time';

const slot = (start: string, end: string) => ({ start, end });

describe('calendarDate', () => {
  it('Reads the date in the given timezone, not in UTC', () => {
    // 23:30 UTC on the 1st is already 00:30 on the 2nd in Warsaw.
    expect(calendarDate(new Date('2026-11-01T23:30:00Z'), 'Europe/Warsaw')).toBe('2026-11-02');
    expect(calendarDate(new Date('2026-11-01T23:30:00Z'), 'UTC')).toBe('2026-11-01');
  });
});

describe('addDays', () => {
  it('Steps forward and back across month and year ends', () => {
    expect(addDays('2026-11-28', 7)).toBe('2026-12-05');
    expect(addDays('2027-01-03', -7)).toBe('2026-12-27');
  });

  it('Is unaffected by a DST change between the two dates', () => {
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
  });
});

describe('dayRange', () => {
  it('Spans the given number of days, both ends inclusive', () => {
    expect(dayRange('2026-11-02', 7)).toEqual({ from: '2026-11-02', to: '2026-11-08' });
    expect(dayRange('2026-11-02', 1)).toEqual({ from: '2026-11-02', to: '2026-11-02' });
  });
});

describe('dateRangeLabel', () => {
  it('Puts the year on the end date only, within one year', () => {
    expect(dateRangeLabel('2026-11-02', '2026-11-08')).toBe('2 November – 8 November 2026');
  });

  it('Puts the year on both dates when the range crosses a year end', () => {
    expect(dateRangeLabel('2026-12-28', '2027-01-03')).toBe('28 December 2026 – 3 January 2027');
  });

  it('Names the calendar days it is given, whatever the browser timezone', () => {
    expect(dateRangeLabel('2026-12-31', '2026-12-31')).toBe('31 December – 31 December 2026');
  });
});

describe('slotLabel', () => {
  it('Spells the slot out on the practice wall clock', () => {
    expect(
      slotLabel(slot('2026-11-02T08:00:00.000Z', '2026-11-02T09:00:00.000Z'), 'Europe/Warsaw'),
    ).toBe('Monday, 2 November 2026, 09:00–10:00');
  });

  it('Names the practice day even when the UTC date differs', () => {
    expect(
      slotLabel(slot('2026-11-02T23:00:00.000Z', '2026-11-03T00:00:00.000Z'), 'Europe/Warsaw'),
    ).toBe('Tuesday, 3 November 2026, 00:00–01:00');
  });
});

describe('instantLabel', () => {
  it('Reads one instant on the practice wall clock', () => {
    expect(instantLabel('2026-11-02T08:00:00.000Z', 'Europe/Warsaw')).toBe(
      'Monday, 2 November 2026, 09:00',
    );
  });
});

describe('groupSlotsByDay', () => {
  it('Labels each slot with its wall-clock hour in the practice timezone', () => {
    const [monday] = groupSlotsByDay(
      [slot('2026-11-02T08:00:00.000Z', '2026-11-02T09:00:00.000Z')],
      'Europe/Warsaw',
    );

    expect(monday).toEqual({
      date: '2026-11-02',
      label: 'Monday 2 November',
      times: [{ start: '2026-11-02T08:00:00.000Z', label: '09:00' }],
    });
  });

  it('Files a slot under the practice day it falls on, even when the UTC date differs', () => {
    const days = groupSlotsByDay(
      [
        slot('2026-11-02T22:00:00.000Z', '2026-11-02T23:00:00.000Z'),
        slot('2026-11-02T23:00:00.000Z', '2026-11-03T00:00:00.000Z'),
      ],
      'Europe/Warsaw',
    );

    expect(days.map(({ date, times }) => [date, times.map(({ label }) => label)])).toEqual([
      ['2026-11-02', ['23:00']],
      ['2026-11-03', ['00:00']],
    ]);
  });

  it('Keeps the same wall-clock hour across a DST change', () => {
    // Warsaw is UTC+2 before 25 October 2026 and UTC+1 after it.
    const days = groupSlotsByDay(
      [
        slot('2026-10-24T07:00:00.000Z', '2026-10-24T08:00:00.000Z'),
        slot('2026-10-26T08:00:00.000Z', '2026-10-26T09:00:00.000Z'),
      ],
      'Europe/Warsaw',
    );

    expect(days.map(({ times }) => times[0]?.label)).toEqual(['09:00', '09:00']);
  });

  it('Has nothing to show for no slots', () => {
    expect(groupSlotsByDay([], 'UTC')).toEqual([]);
  });
});

describe('practiceInstant', () => {
  it('Reads a winter wall-clock time at UTC+1', () => {
    expect(practiceInstant('2026-11-02T09:00', 'Europe/Warsaw')).toBe('2026-11-02T08:00:00.000Z');
  });

  it('Reads a summer wall-clock time at UTC+2', () => {
    expect(practiceInstant('2026-07-01T09:00', 'Europe/Warsaw')).toBe('2026-07-01T07:00:00.000Z');
  });

  it('Answers null for a time the spring-forward skips', () => {
    expect(practiceInstant('2026-03-29T02:30', 'Europe/Warsaw')).toBeNull();
  });

  it('Takes the earlier of the two fall-back times', () => {
    expect(practiceInstant('2026-10-25T02:30', 'Europe/Warsaw')).toBe('2026-10-25T00:30:00.000Z');
  });

  it('Answers null for anything that is not a wall-clock time', () => {
    expect(practiceInstant('', 'Europe/Warsaw')).toBeNull();
    expect(practiceInstant('2026-11-02 09:00', 'Europe/Warsaw')).toBeNull();
  });
});

describe('rangeLabel', () => {
  it('Names one day for a range within it', () => {
    expect(
      rangeLabel(
        { start: '2026-11-02T08:00:00.000Z', end: '2026-11-02T11:30:00.000Z' },
        'Europe/Warsaw',
      ),
    ).toBe('Monday, 2 November 2026, 09:00–12:30');
  });

  it('Names both days for a range that crosses midnight', () => {
    expect(
      rangeLabel(
        { start: '2026-11-02T08:00:00.000Z', end: '2026-11-04T16:00:00.000Z' },
        'Europe/Warsaw',
      ),
    ).toBe('Monday, 2 November 2026 at 09:00 – Wednesday, 4 November 2026 at 17:00');
  });
});
