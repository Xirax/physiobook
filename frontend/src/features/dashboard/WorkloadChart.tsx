import type { WorkloadGranularity, WorkloadPeriod } from '@physiobook/shared';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import styles from './Dashboard.module.scss';
import { periodLabel } from './workload-range';

const SERIES = [
  { key: 'booked', label: 'Booked', colour: 'var(--colour-series-1)' },
  { key: 'open', label: 'Open', colour: 'var(--colour-series-2)' },
] as const;

const CHART_HEIGHT = 280;

export interface WorkloadChartProps {
  periods: WorkloadPeriod[];
  granularity: WorkloadGranularity;
}

export const WorkloadChart = ({ periods, granularity }: WorkloadChartProps) => {
  const data = periods.map((period) => ({
    ...period,
    label: periodLabel(period.period, granularity),
  }));

  return (
    <figure className={styles.chart}>
      <ul className={styles.legend} aria-label="Legend">
        {SERIES.map(({ key, label, colour }) => (
          <li key={key}>
            <span className={styles.swatch} style={{ background: colour }} />
            {label}
          </li>
        ))}
      </ul>

      {/* The table below carries the same numbers for assistive technology. */}
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--colour-border)" />
            <XAxis dataKey="label" tickLine={false} interval="preserveStartEnd" fontSize={12} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
            <Tooltip cursor={{ fill: 'var(--colour-surface-sunken)' }} />
            {SERIES.map(({ key, label, colour }, index) => (
              <Bar
                key={key}
                dataKey={key}
                name={label}
                stackId="slots"
                fill={colour}
                stroke="var(--colour-surface)"
                strokeWidth={2}
                {...(index === SERIES.length - 1 ? { radius: [4, 4, 0, 0] } : {})}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <details>
        <summary>Show as a table</summary>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{granularity === 'day' ? 'Day' : 'Week'}</th>
              <th scope="col">Capacity</th>
              <th scope="col">Booked</th>
              <th scope="col">Open</th>
            </tr>
          </thead>
          <tbody>
            {data.map(({ period, label, capacity, booked, open }) => (
              <tr key={period}>
                <th scope="row">{label}</th>
                <td>{capacity}</td>
                <td>{booked}</td>
                <td>{open}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
};
