import type { AdminAppointment } from '@physiobook/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AppointmentsList } from './AppointmentsList';

const grace: AdminAppointment = {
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

const alan: AdminAppointment = {
  ...grace,
  id: '1c8f8a1d-4b63-4d2f-9a54-7e2a1a7c0b21',
  start: '2026-11-03T13:00:00.000Z',
  end: '2026-11-03T14:00:00.000Z',
  status: 'cancelled_by_admin',
  patient: { ...grace.patient, email: 'alan@example.com', full_name: 'Alan Turing' },
};

const rows = () => screen.getAllByRole('row').slice(1);

describe('AppointmentsList', () => {
  it('Lists each appointment in the practice timezone with its patient and status', () => {
    render(
      <AppointmentsList
        view={{ status: 'success', data: [grace, alan] }}
        timezone="Europe/Warsaw"
        onCancel={vi.fn()}
      />,
    );

    expect(
      rows().map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ),
    ).toEqual([
      ['Monday, 2 November 2026, 09:00–10:00', 'Grace Hoppergrace@example.com', 'Active', 'Cancel'],
      [
        'Tuesday, 3 November 2026, 14:00–15:00',
        'Alan Turingalan@example.com',
        'Cancelled by practice',
        '',
      ],
    ]);
  });

  it('Says when nothing matches', () => {
    render(
      <AppointmentsList
        view={{ status: 'success', data: [] }}
        timezone="Europe/Warsaw"
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByText('No appointments match these filters.')).toBeVisible();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('Says it is loading before the first answer', () => {
    render(
      <AppointmentsList view={{ status: 'pending' }} timezone="Europe/Warsaw" onCancel={vi.fn()} />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Loading the appointments…');
  });

  it('Offers a retry when the list cannot be loaded', async () => {
    const onRetry = vi.fn();
    render(
      <AppointmentsList
        view={{ status: 'error', onRetry }}
        timezone="Europe/Warsaw"
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('The appointments could not be loaded.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('Keeps the earlier list under a notice when a refresh fails', () => {
    render(
      <AppointmentsList
        view={{ status: 'stale', data: [grace], onRetry: vi.fn() }}
        timezone="Europe/Warsaw"
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('could not be fetched');
    expect(rows()).toHaveLength(1);
  });

  it('Offers a cancel only on active appointments, naming whose and when', async () => {
    const onCancel = vi.fn();
    render(
      <AppointmentsList
        view={{ status: 'success', data: [grace, alan] }}
        timezone="Europe/Warsaw"
        onCancel={onCancel}
      />,
    );

    const cancels = screen.getAllByRole('button', { name: /^Cancel / });
    expect(cancels).toHaveLength(1);

    await userEvent.click(
      screen.getByRole('button', {
        name: 'Cancel Grace Hopper’s appointment on Monday, 2 November 2026, 09:00–10:00',
      }),
    );
    expect(onCancel).toHaveBeenCalledWith(grace);
  });
});
