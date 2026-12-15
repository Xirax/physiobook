import type { UpcomingAppointment } from '@physiobook/shared';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Countdown } from './Countdown';

const appointment = (start: string, end: string): UpcomingAppointment => ({
  id: start,
  start,
  end,
  status: 'active',
  can_cancel: true,
  cancellable_until: start,
});

const soon = appointment('2026-11-02T08:10:00.000Z', '2026-11-02T09:10:00.000Z');
const later = appointment('2026-11-04T09:00:00.000Z', '2026-11-04T10:00:00.000Z');

describe('Countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-11-02T08:00:00.000Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Names the nearest appointment on the practice clock and the time left', () => {
    render(<Countdown upcoming={[soon, later]} timezone="Europe/Warsaw" />);

    expect(screen.getByRole('timer')).toHaveTextContent('10 minutes 0 seconds');
    expect(screen.getByText('Monday, 2 November 2026, 09:10–10:10')).toBeVisible();
  });

  it('Ticks down every second', () => {
    render(<Countdown upcoming={[soon]} timezone="Europe/Warsaw" />);

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(screen.getByRole('timer')).toHaveTextContent('9 minutes 57 seconds');
  });

  it('Moves on to the next appointment once the nearest has started', () => {
    render(<Countdown upcoming={[soon, later]} timezone="Europe/Warsaw" />);

    act(() => {
      vi.advanceTimersByTime(10 * 60_000 + 1000);
    });

    expect(screen.getByRole('timer')).toHaveTextContent('2 days 0 hours');
    expect(screen.getByText('Wednesday, 4 November 2026, 10:00–11:00')).toBeVisible();
  });

  it('Shows nothing once no appointment is left ahead', () => {
    render(<Countdown upcoming={[soon]} timezone="Europe/Warsaw" />);

    act(() => {
      vi.advanceTimersByTime(11 * 60_000);
    });

    expect(screen.queryByRole('timer')).toBeNull();
  });
});
