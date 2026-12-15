import type { UpcomingAppointment } from '@physiobook/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { UpcomingList } from './UpcomingList';

const appointment = (overrides: Partial<UpcomingAppointment> = {}): UpcomingAppointment => ({
  id: '0b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10',
  start: '2026-11-04T08:00:00.000Z',
  end: '2026-11-04T09:00:00.000Z',
  status: 'active',
  can_cancel: true,
  cancellable_until: '2026-11-03T08:00:00.000Z',
  ...overrides,
});

const renderList = (upcoming: UpcomingAppointment[], onCancel = vi.fn()) => {
  render(
    <MemoryRouter>
      <UpcomingList upcoming={upcoming} timezone="Europe/Warsaw" onCancel={onCancel} />
    </MemoryRouter>,
  );

  return onCancel;
};

describe('UpcomingList', () => {
  it('Lets an eligible appointment be cancelled', async () => {
    const eligible = appointment();
    const onCancel = renderList([eligible]);

    expect(screen.getByText('Wednesday, 4 November 2026, 09:00–10:00')).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Cancel appointment on Wednesday, 4 November 2026, 09:00–10:00',
      }),
    );

    expect(onCancel).toHaveBeenCalledWith(eligible);
  });

  it('Disables cancelling inside the cutoff and says why, on the practice clock', () => {
    renderList([appointment({ can_cancel: false })]);

    const button = screen.getByRole('button', { name: /Cancel appointment on/ });

    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(
      'Too close to cancel online — cancelling closed on Tuesday, 3 November 2026, 09:00.',
    );
  });

  it('Tags a cancelled appointment and offers no cancel button for it', () => {
    renderList([
      appointment({ status: 'cancelled', can_cancel: false }),
      appointment({ id: '1b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10', status: 'cancelled_by_admin' }),
    ]);

    expect(screen.getByText('Cancelled')).toBeVisible();
    expect(screen.getByText('Cancelled by the practice')).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('Links to booking when nothing is upcoming', () => {
    renderList([]);

    expect(screen.getByText(/No upcoming appointments/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Book an appointment' })).toHaveAttribute(
      'href',
      '/book',
    );
  });
});
