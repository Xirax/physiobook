import type { WorkloadPeriod } from '@physiobook/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { WorkloadChart } from './WorkloadChart';

const periods: WorkloadPeriod[] = [
  { period: '2026-11-02', capacity: 8, booked: 3, open: 5 },
  { period: '2026-11-03', capacity: 0, booked: 0, open: 0 },
];

describe('WorkloadChart', () => {
  it('Names both series in a legend', () => {
    render(<WorkloadChart periods={periods} granularity="day" />);

    expect(
      within(screen.getByRole('list', { name: 'Legend' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Booked', 'Open']);
  });

  it('Offers every period’s numbers as a table', async () => {
    render(<WorkloadChart periods={periods} granularity="day" />);

    await userEvent.click(screen.getByText('Show as a table'));

    expect(
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent),
    ).toEqual(['Mon 2 Nov835', 'Tue 3 Nov000']);
  });

  it('Labels weeks by their Monday', async () => {
    render(
      <WorkloadChart
        periods={[{ period: '2026-11-02', capacity: 40, booked: 12, open: 28 }]}
        granularity="week"
      />,
    );

    await userEvent.click(screen.getByText('Show as a table'));

    expect(screen.getByRole('columnheader', { name: 'Week' })).toBeVisible();
    expect(screen.getByRole('rowheader', { name: 'Week of 2 Nov' })).toBeVisible();
  });
});
