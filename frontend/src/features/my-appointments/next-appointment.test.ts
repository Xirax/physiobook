import type { UpcomingAppointment } from '@physiobook/shared';
import { describe, expect, it } from 'vitest';

import { formatCountdown, nearestUpcoming, nextListChange } from './next-appointment';

const NOW = new Date('2026-11-02T08:00:00.000Z');

const appointment = (
  start: string,
  status: UpcomingAppointment['status'] = 'active',
): UpcomingAppointment => ({
  id: start,
  start,
  end: start,
  status,
  can_cancel: true,
  cancellable_until: start,
});

describe('nearestUpcoming', () => {
  it('Picks the first active appointment', () => {
    const first = appointment('2026-11-03T09:00:00.000Z');
    const second = appointment('2026-11-04T09:00:00.000Z');

    expect(nearestUpcoming([first, second], NOW)).toBe(first);
  });

  it('Skips cancelled appointments', () => {
    const live = appointment('2026-11-04T09:00:00.000Z');

    expect(
      nearestUpcoming(
        [
          appointment('2026-11-03T09:00:00.000Z', 'cancelled'),
          appointment('2026-11-03T10:00:00.000Z', 'cancelled_by_admin'),
          live,
        ],
        NOW,
      ),
    ).toBe(live);
  });

  it('Skips one that has started, including one starting this very instant', () => {
    const next = appointment('2026-11-02T10:00:00.000Z');

    expect(
      nearestUpcoming(
        [appointment('2026-11-02T07:00:00.000Z'), appointment('2026-11-02T08:00:00.000Z'), next],
        NOW,
      ),
    ).toBe(next);
  });

  it('Finds nothing in an empty list', () => {
    expect(nearestUpcoming([], NOW)).toBeUndefined();
  });
});

describe('nextListChange', () => {
  const at = (iso: string) => Date.parse(iso);

  it('Is the cutoff of a cancellable appointment when that comes first', () => {
    const cancellable = {
      ...appointment('2026-11-03T09:00:00.000Z'),
      cancellable_until: '2026-11-02T09:00:00.000Z',
    };

    expect(nextListChange([cancellable], NOW.getTime())).toBe(at('2026-11-02T09:00:00.000Z'));
  });

  it('Ignores the cutoff of one that can no longer be cancelled', () => {
    const locked = {
      ...appointment('2026-11-02T10:00:00.000Z'),
      can_cancel: false,
      cancellable_until: '2026-11-01T10:00:00.000Z',
    };

    expect(nextListChange([locked], NOW.getTime())).toBe(at('2026-11-02T10:00:00.000Z'));
  });

  it('Counts the start of a cancelled appointment, which still moves it to past', () => {
    const cancelled = {
      ...appointment('2026-11-02T10:00:00.000Z', 'cancelled'),
      can_cancel: false,
    };

    expect(nextListChange([cancelled], NOW.getTime())).toBe(at('2026-11-02T10:00:00.000Z'));
  });

  it('Skips boundaries already behind, so a fast client clock cannot loop', () => {
    const started = { ...appointment('2026-11-02T07:00:00.000Z'), can_cancel: false };

    expect(nextListChange([started], NOW.getTime())).toBeUndefined();
  });

  it('Has nothing to wait for in an empty list', () => {
    expect(nextListChange([], NOW.getTime())).toBeUndefined();
  });
});

describe('formatCountdown', () => {
  it.each([
    [2 * 86_400_000 + 3 * 3_600_000 + 59_000, '2 days 3 hours'],
    [86_400_000, '1 day 0 hours'],
    [3 * 3_600_000 + 12 * 60_000 + 59_000, '3 hours 12 minutes'],
    [3_600_000, '1 hour 0 minutes'],
    [12 * 60_000 + 5_000, '12 minutes 5 seconds'],
    [1_000, '0 minutes 1 second'],
    [999, '0 minutes 0 seconds'],
    [-5_000, '0 minutes 0 seconds'],
  ])('Reads %i ms as %s', (remainingMs, expected) => {
    expect(formatCountdown(remainingMs)).toBe(expected);
  });
});
