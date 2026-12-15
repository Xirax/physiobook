import { describe, expect, it } from 'vitest';

import { appointmentsQuery, defaultFilter, type AppointmentFilter } from './appointment-filter';

const range = (from: string, to: string): AppointmentFilter => ({
  view: 'range',
  from,
  to,
  status: 'any',
});

describe('defaultFilter', () => {
  it('Shows upcoming active appointments with the last 30 days preset as the range', () => {
    expect(defaultFilter('2026-11-30')).toEqual({
      view: 'upcoming',
      from: '2026-11-01',
      to: '2026-11-30',
      status: 'active',
    });
  });
});

describe('appointmentsQuery', () => {
  it('Asks for upcoming appointments without a range', () => {
    expect(appointmentsQuery(defaultFilter('2026-11-30'))).toEqual({
      ok: true,
      query: { status: 'active' },
    });
  });

  it('Asks for the range when one is chosen', () => {
    expect(appointmentsQuery(range('2026-10-01', '2026-10-31'))).toEqual({
      ok: true,
      query: { from: '2026-10-01', to: '2026-10-31', status: 'any' },
    });
  });

  it('Refuses a range that ends before it starts', () => {
    expect(appointmentsQuery(range('2026-10-31', '2026-10-01'))).toEqual({
      ok: false,
      error: 'The range must end on or after its first day',
    });
  });

  it('Refuses a range longer than 92 days', () => {
    expect(appointmentsQuery(range('2026-01-01', '2026-04-03'))).toEqual({
      ok: false,
      error: 'The range can span at most 92 days',
    });
  });

  it('Refuses a missing date', () => {
    expect(appointmentsQuery(range('', '2026-10-31'))).toEqual({
      ok: false,
      error: 'Enter a date as YYYY-MM-DD',
    });
  });
});
