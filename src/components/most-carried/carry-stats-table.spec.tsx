import { describe, expect, it } from 'vitest';

import {
  renderWithContext,
  screen,
  within
} from '../../../test/render-with-context.tsx';
import { CarryStatsTable } from './carry-stats-table.tsx';

describe('<CarryStatsTable />', () => {
  const data = [
    {
      id: 'item-1',
      name: 'Knife',
      itemCount: 2,
      carryCount: 7,
      color: 'blue'
    },
    {
      id: 'item-2',
      name: 'Light',
      itemCount: 5,
      carryCount: 3,
      color: 'green'
    }
  ];

  it('sorts and labels rows by carries', () => {
    renderWithContext(<CarryStatsTable data={data} metric="carries" />);

    expect(screen.getByRole('columnheader', { name: 'Carries' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: '%' })).toBeVisible();

    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).getByText('Knife')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Light')).toBeInTheDocument();
    expect(within(rows[3]).getByText('Summary')).toBeInTheDocument();
  });

  it('sorts and labels rows by items', () => {
    renderWithContext(<CarryStatsTable data={data} metric="items" />);

    expect(screen.getByRole('columnheader', { name: 'Items' })).toBeVisible();
    expect(screen.getByRole('columnheader', { name: '%' })).toBeVisible();

    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).getByText('Light')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Knife')).toBeInTheDocument();
  });

  it('renders a summary-only table for empty data', () => {
    renderWithContext(<CarryStatsTable data={[]} metric="carries" />);

    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(within(rows[1]).getByText('Summary')).toBeInTheDocument();
    expect(within(rows[1]).getByText('0')).toBeInTheDocument();
  });
});
