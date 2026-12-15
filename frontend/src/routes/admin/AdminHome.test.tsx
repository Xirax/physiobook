import { errorCodes } from '@physiobook/shared';
import type { AdminAppointment, PracticeSettings } from '@physiobook/shared';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SETTINGS_PATH } from '../../features/availability/availability-api';
import { ADMIN_APPOINTMENTS_PATH, hardCancelPath } from '../../features/dashboard/appointments-api';
import { TIME_OFF_PATH } from '../../features/dashboard/time-off-api';
import { WORKLOAD_PATH } from '../../features/dashboard/workload-api';
import { ApiError } from '../../lib/api-client';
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
  if (path === TIME_OFF_PATH) return [];
  if (path.startsWith(WORKLOAD_PATH)) {
    return [{ period: '2026-11-02', capacity: 8, booked: 3, open: 5 }];
  }
  if (path.startsWith(ADMIN_APPOINTMENTS_PATH)) {
    return path.includes('from=') ? [past] : [upcoming];
  }

  return undefined;
};

const openDashboard = async (answer = practice) => {
  const rendered = renderAppAt('/admin', { session: testAdmin, answer });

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

describe('Hard-cancelling from the dashboard', () => {
  const cancelButton = /^Cancel Grace Hopper’s appointment/;

  const practiceCancelling = (cancel: () => unknown): NonNullable<AppStubOptions['answer']> => {
    let cancelled = false;

    return (path, options) => {
      if (path === hardCancelPath(upcoming.id)) {
        cancelled = true;

        return cancel();
      }
      if (path.startsWith(`${ADMIN_APPOINTMENTS_PATH}?`)) return cancelled ? [] : [upcoming];

      return practice(path, options);
    };
  };

  it('Cancels after confirming, then shows the refreshed list with focus on the outcome', async () => {
    const { api } = await openDashboard(
      practiceCancelling(() => ({ ...upcoming, status: 'cancelled_by_admin' })),
    );

    await userEvent.click(await appointments().findByRole('button', { name: cancelButton }));

    const dialog = screen.getByRole('dialog', { name: 'Cancel this appointment?' });
    expect(dialog).toHaveAccessibleDescription(
      'Grace Hopper, Monday, 2 November 2026, 09:00–10:00 The patient will be emailed that the practice cancelled it.',
    );

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel appointment' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Cancelled Grace Hopper, Monday, 2 November 2026, 09:00–10:00. The patient is being emailed.',
    );
    expect(await appointments().findByText('No appointments match these filters.')).toBeVisible();
    expect(screen.getByRole('status')).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.request).toHaveBeenCalledWith(
      hardCancelPath(upcoming.id),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('Leaves the appointment alone when the admin keeps it', async () => {
    const { api } = await openDashboard(practiceCancelling(() => upcoming));

    await userEvent.click(await appointments().findByRole('button', { name: cancelButton }));
    await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(appointments().getByText('Grace Hopper')).toBeVisible();
    expect(api.request).not.toHaveBeenCalledWith(hardCancelPath(upcoming.id), expect.anything());
  });

  it('Explains a refusal, refreshes the list and focuses the explanation', async () => {
    await openDashboard(
      practiceCancelling(() => {
        throw new ApiError(409, { code: errorCodes.ALREADY_CANCELLED, message: 'Cancelled' });
      }),
    );

    await userEvent.click(await appointments().findByRole('button', { name: cancelButton }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel appointment' }));

    expect(await appointments().findByRole('alert')).toHaveTextContent(
      'That appointment was already cancelled. The list is up to date again.',
    );
    expect(await appointments().findByText('No appointments match these filters.')).toBeVisible();
    expect(appointments().getByRole('alert')).toHaveFocus();
  });
});

describe('The admin dashboard workload', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-04T10:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const workload = () => within(screen.getByRole('region', { name: 'Workload' }));

  const workloadRequests = (api: Awaited<ReturnType<typeof openDashboard>>['api']) =>
    vi
      .mocked(api.request)
      .mock.calls.map(([path]) => path)
      .filter((path) => path.startsWith(WORKLOAD_PATH));

  it('Charts the next 14 days by day', async () => {
    const { api } = await openDashboard();

    expect(await workload().findByRole('list', { name: 'Legend' })).toBeVisible();
    expect(
      workload().getByText('4 November – 17 November 2026. Counts are one-hour slots.'),
    ).toBeVisible();
    expect(workloadRequests(api)).toEqual([
      `${WORKLOAD_PATH}?from=2026-11-04&to=2026-11-17&granularity=day`,
    ]);
  });

  it('Switches to whole ISO weeks', async () => {
    const { api } = await openDashboard();
    await workload().findByRole('list', { name: 'Legend' });

    await userEvent.click(workload().getByRole('radio', { name: 'Week' }));

    expect(await workload().findByRole('rowheader', { name: 'Week of 2 Nov' })).toBeInTheDocument();
    expect(workloadRequests(api).at(-1)).toBe(
      `${WORKLOAD_PATH}?from=2026-11-02&to=2027-01-24&granularity=week`,
    );
  });

  it('Refetches after a hard-cancel, since the booked counts changed', async () => {
    const { api } = await openDashboard();
    await workload().findByRole('list', { name: 'Legend' });

    await userEvent.click(
      await appointments().findByRole('button', { name: /^Cancel Grace Hopper’s appointment/ }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel appointment' }));

    await vi.waitFor(() => {
      expect(workloadRequests(api)).toHaveLength(2);
    });
  });

  it('Offers a retry when the workload cannot be loaded', async () => {
    await openDashboard((path, options) => {
      if (path.startsWith(WORKLOAD_PATH)) throw new Error('offline');

      return practice(path, options);
    });

    expect(await workload().findByRole('alert')).toHaveTextContent(
      'The workload could not be loaded.',
    );
  });
});

describe('Booking time off from the dashboard', () => {
  const timeOff = () => within(screen.getByRole('region', { name: 'Time off' }));

  const fill = (start: string, end: string) => {
    fireEvent.change(timeOff().getByLabelText('Starts'), { target: { value: start } });
    fireEvent.change(timeOff().getByLabelText('Ends'), { target: { value: end } });
  };

  const booking =
    (answer: (body: unknown) => unknown): NonNullable<AppStubOptions['answer']> =>
    (path, options) =>
      path === TIME_OFF_PATH && options?.method === 'POST'
        ? answer(options.body)
        : practice(path, options);

  const timeOffPosts = (api: Awaited<ReturnType<typeof openDashboard>>['api']) =>
    vi
      .mocked(api.request)
      .mock.calls.filter(([path, options]) => path === TIME_OFF_PATH && options?.method === 'POST');

  it('Books the range read on the practice clock, then clears the form and focuses the outcome', async () => {
    const { api } = await openDashboard(
      booking(() => ({
        id: '2d9f9b2e-5c74-4e3f-8b65-8f3b2b8d1c32',
        start: '2026-11-02T08:00:00.000Z',
        end: '2026-11-02T11:30:00.000Z',
        note: 'Dentist',
      })),
    );

    fill('2026-11-02T09:00', '2026-11-02T12:30');
    await userEvent.type(timeOff().getByLabelText(/^Note/), 'Dentist');
    await userEvent.click(timeOff().getByRole('button', { name: 'Book time off' }));

    expect(await timeOff().findByRole('status')).toHaveTextContent(
      'Time off booked: Monday, 2 November 2026, 09:00–12:30.',
    );
    expect(vi.mocked(api.request)).toHaveBeenCalledWith(
      TIME_OFF_PATH,
      expect.objectContaining({
        method: 'POST',
        body: {
          start: '2026-11-02T08:00:00.000Z',
          end: '2026-11-02T11:30:00.000Z',
          note: 'Dentist',
        },
      }),
    );
    expect(timeOff().getByLabelText('Starts')).toHaveValue('');
    expect(timeOff().getByRole('status')).toHaveFocus();
  });

  it('Lists what the range overlaps when the API refuses it', async () => {
    await openDashboard(
      booking(() => {
        const body = {
          code: errorCodes.TIME_OFF_CONFLICT,
          message: 'Time off overlaps existing blocks',
          conflicts: [
            {
              id: upcoming.id,
              kind: 'appointment',
              start: '2026-11-02T08:00:00.000Z',
              end: '2026-11-02T09:00:00.000Z',
            },
          ],
        };
        throw new ApiError(409, body, body);
      }),
    );

    fill('2026-11-02T09:00', '2026-11-02T12:30');
    await userEvent.click(timeOff().getByRole('button', { name: 'Book time off' }));

    const alert = await timeOff().findByRole('alert');
    expect(alert).toHaveTextContent('That time overlaps what is listed below.');
    expect(within(alert).getByRole('list', { name: 'Overlapping bookings' })).toHaveTextContent(
      'Appointment: Monday, 2 November 2026, 09:00–10:00',
    );
    expect(timeOff().getByLabelText('Starts')).toHaveValue('2026-11-02T09:00');
  });

  it('Explains invalid times inline and sends nothing', async () => {
    const { api } = await openDashboard(booking(() => ({})));

    fill('2026-11-02T12:00', '2026-11-02T09:00');
    await userEvent.click(timeOff().getByRole('button', { name: 'Book time off' }));

    expect(timeOff().getByText('Time off must end after it starts')).toBeVisible();
    expect(timeOff().getByLabelText('Ends')).toHaveAttribute('aria-invalid', 'true');
    expect(timeOff().getByLabelText('Ends')).toHaveFocus();
    expect(timeOffPosts(api)).toEqual([]);
  });
});

describe('Removing time off from the dashboard', () => {
  const dentist = {
    id: '2d9f9b2e-5c74-4e3f-8b65-8f3b2b8d1c32',
    start: '2026-11-02T08:00:00.000Z',
    end: '2026-11-02T11:30:00.000Z',
    note: 'Dentist',
  };
  const removeButton = 'Remove time off on Monday, 2 November 2026, 09:00–12:30';

  const timeOff = () => within(screen.getByRole('region', { name: 'Time off' }));

  const practiceRemoving = (remove: () => unknown): NonNullable<AppStubOptions['answer']> => {
    let removed = false;

    return (path, options) => {
      if (path === `${TIME_OFF_PATH}/${dentist.id}`) {
        removed = true;

        return remove();
      }
      if (path === TIME_OFF_PATH) return removed ? [] : [dentist];

      return practice(path, options);
    };
  };

  it('Lists upcoming time off with its note', async () => {
    await openDashboard(practiceRemoving(() => null));

    expect(await timeOff().findByRole('button', { name: removeButton })).toBeVisible();
    expect(timeOff().getByText('Dentist')).toBeVisible();
  });

  it('Removes it, says the hours are bookable again and keeps focus on that message', async () => {
    const { api } = await openDashboard(practiceRemoving(() => null));

    await userEvent.click(await timeOff().findByRole('button', { name: removeButton }));

    expect(await timeOff().findByRole('status')).toHaveTextContent(
      'Time off removed: Monday, 2 November 2026, 09:00–12:30. Those hours are bookable again.',
    );
    expect(await timeOff().findByText('No upcoming time off.')).toBeVisible();
    expect(timeOff().getByRole('status')).toHaveFocus();
    expect(api.request).toHaveBeenCalledWith(
      `${TIME_OFF_PATH}/${dentist.id}`,
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('Explains a refusal, refreshes the list and focuses the explanation', async () => {
    await openDashboard(
      practiceRemoving(() => {
        throw new ApiError(409, { code: errorCodes.ALREADY_CANCELLED, message: 'Cancelled' });
      }),
    );

    await userEvent.click(await timeOff().findByRole('button', { name: removeButton }));

    expect(await timeOff().findByRole('alert')).toHaveTextContent(
      'That time off was already removed. The list is up to date again.',
    );
    expect(await timeOff().findByText('No upcoming time off.')).toBeVisible();
    expect(timeOff().getByRole('alert')).toHaveFocus();
  });

  it('Shows newly booked time off in the list', async () => {
    let booked = false;
    await openDashboard((path, options) => {
      if (path === TIME_OFF_PATH && options?.method === 'POST') {
        booked = true;

        return dentist;
      }
      if (path === TIME_OFF_PATH) return booked ? [dentist] : [];

      return practice(path, options);
    });
    expect(await timeOff().findByText('No upcoming time off.')).toBeVisible();

    fireEvent.change(timeOff().getByLabelText('Starts'), { target: { value: '2026-11-02T09:00' } });
    fireEvent.change(timeOff().getByLabelText('Ends'), { target: { value: '2026-11-02T12:30' } });
    await userEvent.click(timeOff().getByRole('button', { name: 'Book time off' }));

    expect(await timeOff().findByRole('button', { name: removeButton })).toBeVisible();
  });
});
