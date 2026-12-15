import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PastList } from './PastList';

describe('PastList', () => {
  it('Lists past appointments, tagging the cancelled ones', () => {
    render(
      <PastList
        timezone="Europe/Warsaw"
        past={[
          {
            id: '0b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10',
            start: '2026-10-05T08:00:00.000Z',
            end: '2026-10-05T09:00:00.000Z',
            status: 'active',
          },
          {
            id: '1b7e7f0c-3a52-4c1e-8f43-6d1f0f6b9a10',
            start: '2026-10-01T08:00:00.000Z',
            end: '2026-10-01T09:00:00.000Z',
            status: 'cancelled',
          },
        ]}
      />,
    );

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Monday, 5 October 2026, 10:00–11:00')).toBeVisible();
    expect(screen.getByText('Cancelled')).toBeVisible();
  });

  it('Says so when there are none', () => {
    render(<PastList timezone="Europe/Warsaw" past={[]} />);

    expect(screen.getByText('No past appointments.')).toBeVisible();
  });
});
