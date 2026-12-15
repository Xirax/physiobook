import type { TimeOff } from '@physiobook/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { TimeOffList, type TimeOffListProps } from './TimeOffList';

const dentist: TimeOff = {
  id: '2d9f9b2e-5c74-4e3f-8b65-8f3b2b8d1c32',
  start: '2026-11-02T08:00:00.000Z',
  end: '2026-11-02T11:30:00.000Z',
  note: 'Dentist',
};

const holiday: TimeOff = {
  id: '3e0a0c3f-6d85-4f40-9c76-903c3c9e2d43',
  start: '2026-12-21T07:00:00.000Z',
  end: '2026-12-24T16:00:00.000Z',
  note: null,
};

const renderList = (overrides: Partial<TimeOffListProps> = {}) => {
  const props: TimeOffListProps = {
    view: { status: 'success', data: [dentist, holiday] },
    timezone: 'Europe/Warsaw',
    removing: false,
    onRemove: vi.fn(),
    ...overrides,
  };

  render(<TimeOffList {...props} />);

  return props;
};

describe('TimeOffList', () => {
  it('Lists each time off in the practice timezone with its note', () => {
    renderList();

    const items = within(screen.getByRole('list', { name: 'Upcoming time off' })).getAllByRole(
      'listitem',
    );

    expect(items.map((item) => item.textContent)).toEqual([
      'Monday, 2 November 2026, 09:00–12:30DentistRemove',
      'Monday, 21 December 2026 at 08:00 – Thursday, 24 December 2026 at 17:00Remove',
    ]);
  });

  it('Removes the time off whose button was pressed', async () => {
    const { onRemove } = renderList();

    await userEvent.click(
      screen.getByRole('button', {
        name: 'Remove time off on Monday, 2 November 2026, 09:00–12:30',
      }),
    );

    expect(onRemove).toHaveBeenCalledWith(dentist);
  });

  it('Locks every remove while one is in flight', () => {
    renderList({ removing: true });

    for (const button of screen.getAllByRole('button', { name: /^Remove time off/ })) {
      expect(button).toBeDisabled();
    }
  });

  it('Says when there is none', () => {
    renderList({ view: { status: 'success', data: [] } });

    expect(screen.getByText('No upcoming time off.')).toBeVisible();
  });

  it('Says it is loading, and offers a retry when it cannot load', async () => {
    renderList({ view: { status: 'pending' } });
    expect(screen.getByRole('status')).toHaveTextContent('Loading the time off…');

    const onRetry = vi.fn();
    renderList({ view: { status: 'error', onRetry } });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
