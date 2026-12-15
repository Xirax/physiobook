import { describe, expect, it } from 'vitest';

import { periodLabel, workloadRange } from './workload-range';

describe('workloadRange', () => {
  it('Covers the next 14 days by day', () => {
    expect(workloadRange('2026-11-04', 'day')).toEqual({
      from: '2026-11-04',
      to: '2026-11-17',
      granularity: 'day',
    });
  });

  it('Covers 12 whole ISO weeks from this week’s Monday by week', () => {
    expect(workloadRange('2026-11-04', 'week')).toEqual({
      from: '2026-11-02',
      to: '2027-01-24',
      granularity: 'week',
    });
  });

  it('Starts the weeks on today when today is a Monday', () => {
    expect(workloadRange('2026-11-02', 'week').from).toBe('2026-11-02');
  });

  it('Starts the weeks on the Monday before a Sunday', () => {
    expect(workloadRange('2026-11-08', 'week').from).toBe('2026-11-02');
  });
});

describe('periodLabel', () => {
  it('Names a day by its weekday and date', () => {
    expect(periodLabel('2026-11-02', 'day')).toBe('Mon 2 Nov');
  });

  it('Names a week by its Monday', () => {
    expect(periodLabel('2026-11-02', 'week')).toBe('Week of 2 Nov');
  });
});
