import { errorCodes } from '@physiobook/shared';
import type { MyAppointmentsResponse, UpcomingAppointment } from '@physiobook/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderAppAt, testUser } from '../../tests/render-app';
import { SETTINGS_PATH } from '../features/availability/availability-api';
import {
  cancelPath,
  LIST_CHANGE_MARGIN_MS,
  MY_APPOINTMENTS_PATH,
} from '../features/my-appointments/my-appointments-api';
import { ApiError } from '../lib/api-client';

const NOW = new Date('2026-11-02T08:00:00.000Z');

const settings = {
  timezone: 'Europe/Warsaw',
  slot_duration_minutes: 60,
  reminder_lead_hours: 24,
  cancellation_cutoff_hours: 24,
  updated_at: '2026-10-01T00:00:00.000Z',
};

const eligible: UpcomingAppointment = {
  id: '0b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10',
  start: '2026-11-05T08:00:00.000Z',
  end: '2026-11-05T09:00:00.000Z',
  status: 'active',
  can_cancel: true,
  cancellable_until: '2026-11-04T08:00:00.000Z',
};

const locked: UpcomingAppointment = {
  id: '1b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10',
  start: '2026-11-02T12:00:00.000Z',
  end: '2026-11-02T13:00:00.000Z',
  status: 'active',
  can_cancel: false,
  cancellable_until: '2026-11-01T12:00:00.000Z',
};

const pastOne = {
  id: '2b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10',
  start: '2026-10-05T08:00:00.000Z',
  end: '2026-10-05T09:00:00.000Z',
  status: 'active' as const,
};

/** A stand-in API whose list changes when an appointment is cancelled, as the real one's would. */
const panel = ({
  list = { upcoming: [locked, eligible], past: [pastOne] },
  onCancel,
}: { list?: MyAppointmentsResponse; onCancel?: (id: string) => void } = {}) => {
  let current = list;

  const answer = (path: string, options?: { method?: string }): unknown => {
    if (path === SETTINGS_PATH) return settings;
    if (path === MY_APPOINTMENTS_PATH) return current;

    if (options?.method === 'DELETE') {
      const id = path.slice(path.lastIndexOf('/') + 1);

      onCancel?.(id);
      current = {
        ...current,
        upcoming: current.upcoming.map((appointment) =>
          appointment.id === id ? { ...appointment, status: 'cancelled' } : appointment,
        ),
      };

      return current.upcoming.find((appointment) => appointment.id === id);
    }

    return undefined;
  };

  return { answer };
};

const listFetches = (request: ReturnType<typeof renderAppAt>['api']['request']) =>
  vi.mocked(request).mock.calls.filter(([path]) => path === MY_APPOINTMENTS_PATH).length;

const cancelButton = (name: RegExp) => screen.findByRole('button', { name });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('The appointments panel', () => {
  it('Lists upcoming and past appointments on the practice clock', async () => {
    renderAppAt('/my-appointments', { session: testUser, answer: panel().answer });

    const upcoming = within(await screen.findByRole('region', { name: 'Upcoming' }));
    const past = within(screen.getByRole('region', { name: 'Past' }));

    expect(upcoming.getByText('Monday, 2 November 2026, 13:00–14:00')).toBeVisible();
    expect(upcoming.getByText('Thursday, 5 November 2026, 09:00–10:00')).toBeVisible();
    expect(past.getByText('Monday, 5 October 2026, 10:00–11:00')).toBeVisible();
    expect(screen.getByText('Times are shown in Europe/Warsaw.')).toBeVisible();
  });

  it('Counts down to the nearest upcoming appointment', async () => {
    renderAppAt('/my-appointments', { session: testUser, answer: panel().answer });

    expect(await screen.findByRole('timer')).toHaveTextContent('4 hours 0 minutes');
  });

  it('Disables cancelling inside the cutoff and says why', async () => {
    renderAppAt('/my-appointments', { session: testUser, answer: panel().answer });

    const button = await cancelButton(/Cancel appointment on Monday, 2 November/);

    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(/Too close to cancel online/);
    expect(await cancelButton(/Cancel appointment on Thursday, 5 November/)).toBeEnabled();
  });

  it('Links to booking when there is nothing at all', async () => {
    renderAppAt('/my-appointments', {
      session: testUser,
      answer: panel({ list: { upcoming: [], past: [] } }).answer,
    });

    expect(await screen.findByRole('link', { name: 'Book an appointment' })).toHaveAttribute(
      'href',
      '/book',
    );
  });

  it('Offers a retry when the appointments cannot be loaded', async () => {
    let failing = true;
    const stand = panel();

    renderAppAt('/my-appointments', {
      session: testUser,
      answer: (path, options) => {
        if (path === MY_APPOINTMENTS_PATH && failing) {
          throw new ApiError(500, { code: errorCodes.INTERNAL_ERROR, message: 'boom' });
        }

        return stand.answer(path, options);
      },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your appointments could not be loaded.',
    );

    failing = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Upcoming' })).toBeVisible();
  });

  it('Keeps the earlier list under a retry banner when a refetch fails', async () => {
    let failing = false;
    const stand = panel();

    renderAppAt('/my-appointments', {
      session: testUser,
      answer: (path, options) => {
        if (path === MY_APPOINTMENTS_PATH && failing) {
          throw new ApiError(500, { code: errorCodes.INTERNAL_ERROR, message: 'boom' });
        }

        return stand.answer(path, options);
      },
    });

    await userEvent.click(await cancelButton(/Cancel appointment on Thursday, 5 November/));
    failing = true;
    await userEvent.click(screen.getByRole('button', { name: 'Cancel appointment' }));

    expect(
      await screen.findByText(
        'The latest appointments could not be fetched. This is the list loaded earlier.',
      ),
    ).toBeVisible();
    const upcoming = within(screen.getByRole('region', { name: 'Upcoming' }));
    expect(upcoming.getByText('Thursday, 5 November 2026, 09:00–10:00')).toBeVisible();
    expect(upcoming.queryByText('Cancelled')).toBeNull();

    failing = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await upcoming.findByText('Cancelled')).toBeVisible();
    expect(
      screen.queryByText(
        'The latest appointments could not be fetched. This is the list loaded earlier.',
      ),
    ).toBeNull();
  });
});

describe('Cancelling an appointment', () => {
  it('Disables Cancel by itself once the cutoff passes while the page is open', async () => {
    vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
    const cutoff = '2026-11-02T08:01:00.000Z';
    const closingSoon: UpcomingAppointment = {
      ...eligible,
      cancellable_until: cutoff,
    };

    renderAppAt('/my-appointments', {
      session: testUser,
      answer: (path) => {
        if (path === SETTINGS_PATH) return settings;
        if (path !== MY_APPOINTMENTS_PATH) return undefined;

        return {
          upcoming: [{ ...closingSoon, can_cancel: Date.now() <= Date.parse(cutoff) }],
          past: [],
        } satisfies MyAppointmentsResponse;
      },
    });

    const button = await cancelButton(/Cancel appointment on Thursday, 5 November/);
    expect(button).toBeEnabled();

    await vi.advanceTimersByTimeAsync(Date.parse(cutoff) - NOW.getTime() + LIST_CHANGE_MARGIN_MS);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Cancel appointment on Thursday/ })).toBeDisabled();
    });
    expect(screen.getByText(/Too close to cancel online/)).toBeVisible();
  });

  it('Cancels after confirmation, refetches, and tags the appointment cancelled', async () => {
    const onCancel = vi.fn();
    const { api } = renderAppAt('/my-appointments', {
      session: testUser,
      answer: panel({ onCancel }).answer,
    });

    await userEvent.click(await cancelButton(/Cancel appointment on Thursday, 5 November/));
    const dialog = screen.getByRole('dialog', { name: 'Cancel this appointment?' });
    expect(within(dialog).getByText('Thursday, 5 November 2026, 09:00–10:00')).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel appointment' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Cancelled Thursday, 5 November 2026, 09:00–10:00.',
    );
    expect(onCancel).toHaveBeenCalledWith(eligible.id);
    expect(vi.mocked(api.request)).toHaveBeenCalledWith(
      cancelPath(eligible.id),
      expect.objectContaining({ method: 'DELETE' }),
    );
    await waitFor(() => {
      expect(listFetches(api.request)).toBe(2);
    });
    expect(await screen.findByText('Cancelled')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Leaves everything alone when the patient keeps it', async () => {
    const onCancel = vi.fn();

    renderAppAt('/my-appointments', { session: testUser, answer: panel({ onCancel }).answer });

    await userEvent.click(await cancelButton(/Cancel appointment on Thursday, 5 November/));
    await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('Explains a refusal after losing the race against the cutoff, and refetches', async () => {
    const stand = panel();
    const { api } = renderAppAt('/my-appointments', {
      session: testUser,
      answer: (path, options) => {
        if (options?.method === 'DELETE') {
          throw new ApiError(422, {
            code: errorCodes.CANCELLATION_CUTOFF_PASSED,
            message: 'Too late',
          });
        }

        return stand.answer(path, options);
      },
    });

    await userEvent.click(await cancelButton(/Cancel appointment on Thursday, 5 November/));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel appointment' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('too close to cancel online');
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => {
      expect(listFetches(api.request)).toBe(2);
    });
  });
});
