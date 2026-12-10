import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
  renderWithContext,
  screen,
  waitFor
} from '../../../test/render-with-context.tsx';
import {
  CostOverTimeChart,
  type CostTimelinePoint
} from './cost-over-time-chart.tsx';

const series = [
  { dataKey: 'series-0', name: 'Alpha', color: 'blue' },
  { dataKey: 'series-1', name: 'Beta', color: 'green' }
];

const points: CostTimelinePoint[] = [
  {
    date: new Date(2026, 0, 1, 12).valueOf(),
    'series-0': 10000,
    'series-1': 5000
  },
  {
    date: new Date(2026, 0, 2, 12).valueOf(),
    'series-0': 10000,
    'series-1': 7500
  }
];

const renderChart = (
  overrides?: Partial<React.ComponentProps<typeof CostOverTimeChart>>
) =>
  renderWithContext(
    <CostOverTimeChart
      points={points}
      series={series}
      selectedSeriesId={null}
      isLargerThanPhone={false}
      formatCurrency={() => 'full currency'}
      formatCompactCurrency={() => 'compact currency'}
      {...overrides}
    />
  );

const renderWideChart = (
  overrides?: Partial<React.ComponentProps<typeof CostOverTimeChart>>
) => {
  const getBoundingClientRect = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(0, 0, 400, 300));

  renderChart(overrides);
  getBoundingClientRect.mockRestore();
};

describe('<CostOverTimeChart />', () => {
  it('explains when no dated costs are available', () => {
    renderChart({ points: [] });

    expect(
      screen.getByText(
        'Add costs to items to see your collection grow over time.'
      )
    ).toBeInTheDocument();
  });

  it('uses compact currency ticks on phones', () => {
    renderChart({
      points: [
        {
          date: new Date(2026, 0, 1, 12).valueOf(),
          'series-0': 1358800,
          'series-1': 0
        }
      ]
    });

    expect(screen.getAllByText('compact currency')).not.toHaveLength(0);
  });

  it('uses full currency ticks above phone size', () => {
    renderChart({
      isLargerThanPhone: true,
      points: [
        {
          date: new Date(2026, 0, 1, 12).valueOf(),
          'series-0': 1358800,
          'series-1': 0
        }
      ]
    });

    expect(screen.getAllByText('full currency')).not.toHaveLength(0);
  });

  it('shows grouped cumulative costs in its tooltip', async () => {
    const user = userEvent.setup();
    renderWideChart({ isLargerThanPhone: true });

    await user.pointer({
      target: screen.getByRole('application', {
        name: 'Collection cost over time'
      }),
      coords: { x: 200, y: 50 }
    });

    await waitFor(() => {
      expect(screen.getByText('Jan 1, 2026')).toBeVisible();
    });
    expect(screen.getByText('Alpha')).toBeVisible();
    expect(screen.getByText('Beta')).toBeVisible();
  });

  it('isolates the selected series', async () => {
    const user = userEvent.setup();
    renderWideChart({ isLargerThanPhone: true, selectedSeriesId: 'series-1' });

    await user.pointer({
      target: screen.getByRole('application', {
        name: 'Collection cost over time'
      }),
      coords: { x: 200, y: 50 }
    });

    await waitFor(() => {
      expect(screen.getByText('Beta')).toBeVisible();
    });
    expect(screen.queryByText('Alpha')).not.toBeInTheDocument();
  });
});
