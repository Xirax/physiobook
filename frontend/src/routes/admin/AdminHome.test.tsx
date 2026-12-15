import type { AdminAppointment, PracticeSettings } from '@physiobook/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SETTINGS_PATH } from '../../features/availability/availability-api';
import { ADMIN_APPOINTMENTS_PATH } from '../../features/dashboard/appointments-api';
import { renderAppAt, testAdmin, type AppStubOptions } from '../../../tests/render-app';

const settings: PracticeSettings = {
  timezone: 'Europe/Warsaw',
  slot_duration_minutes: 60,
  reminder_lead_hours: 24,
  cancellation_cutoff_hours: 24,
  updated_at: '2026-11-01T10:00:00.000Z',
};

const upcoming: AdminAppointment = {
  id: '0b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10',
  start: '2026-11-02T08:00:00.000Z',
  end: '2026-11-02T09:00:00.000Z',
  status: 'active',
  patient: {
    id: '4f9d3c4e-6d4f-4a1e-9a0f-3d3f5b1c2a11',
    email: 'grace@example.com',
    full_name: 'Grace Hopper',
  },
};

const past: AdminAppointment = {
  ...upcoming,
  id: '1c8f8a1d-4b63-4d2f-9a54-7e2a1a7c0b21',
  start: '2026-10-05T08:00:00.000Z',
  end: '2026-10-05T09:00:00.000Z',
  status: 'cancelled',
};

const practice: NonNullable<AppStubOptions['answer']> = (path) => {
  if (path === SETTINGS_PATH) return settings;
  if (path.startsWith(ADMIN_APPOINTMENTS_PATH)) {
    return path.includes('from=') ? [past] : [upcoming];
  }

  return undefined;
};

const openDashboard = async () => {
  const rendered = renderAppAt('/admin', { session: testAdmin, answer: practice });

  await screen.findByRole('region', { name: 'Appointments' });

  return rendered;
};

const appointments = () => within(screen.getByRole('region', { name: 'Appointments' }));

const appointmentRequests = (api: Awaited<ReturnType<typeof openDashboard>>['api']) =>
  vi
    .mocked(api.request)
    .mock.calls.map(([path]) => path)
    .filter((path) => path.startsWith(ADMIN_APPOINTMENTS_PATH));

describe('The admin dashboard appointments', () => {
  it('Lists upcoming active appointments by default, in the practice timezone', async () => {
    const { api } = await openDashboard();

    expect(await appointments().findByText('Grace Hopper')).toBeVisible();
    expect(appointments().getByText('Monday, 2 November 2026, 09:00–10:00')).toBeVisible();
    expect(screen.getByText('Times are shown in Europe/Warsaw.')).toBeVisible();
    expect(appointmentRequests(api)).toEqual([`${ADMIN_APPOINTMENTS_PATH}?status=active`]);
  });

  it('Reveals past and cancelled appointments through the range and status filters', async () => {
    const { api } = await openDashboard();
    await appointments().findByText('Grace Hopper');

    await userEvent.click(appointments().getByRole('radio', { name: 'Date range' }));
    fireEvent.change(appointments().getByLabelText('From'), { target: { value: '2026-10-01' } });
    fireEvent.change(appointments().getByLabelText('To'), { target: { value: '2026-10-31' } });
    await userEvent.selectOptions(appointments().getByLabelText('Status'), 'Any status');

    expect(await appointments().findByRole('cell', { name: 'Cancelled by patient' })).toBeVisible();
    expect(appointmentRequests(api).at(-1)).toBe(
      `${ADMIN_APPOINTMENTS_PATH}?from=2026-10-01&to=2026-10-31&status=any`,
    );
  });

  it('Explains a range that does not validate and fetches nothing for it', async () => {
    const { api } = await openDashboard();
    await appointments().findByText('Grace Hopper');

    await userEvent.click(appointments().getByRole('radio', { name: 'Date range' }));
    fireEvent.change(appointments().getByLabelText('From'), { target: { value: '2026-10-31' } });
    fireEvent.change(appointments().getByLabelText('To'), { target: { value: '2026-10-01' } });

    expect(appointments().getByRole('alert')).toHaveTextContent(
      'The range must end on or after its first day',
    );
    expect(appointments().getByLabelText('To')).toHaveAttribute('aria-invalid', 'true');
    expect(appointments().queryByRole('table')).not.toBeInTheDocument();
    expect(
      appointmentRequests(api).some((path) => path.includes('from=2026-10-31&to=2026-10-01')),
    ).toBe(false);
  });

  it('Offers a retry when the practice settings cannot be loaded', async () => {
    renderAppAt('/admin', {
      session: testAdmin,
      answer: (path) => {
        if (path === SETTINGS_PATH) throw new Error('offline');

        return practice(path);
      },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The practice settings could not be loaded.',
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
});
