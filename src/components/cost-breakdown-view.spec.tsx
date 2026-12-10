import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  renderWithContext,
  screen,
  waitFor,
  within
} from '../../test/render-with-context.tsx';
import * as carryItemHooks from '../hooks/use-carry-items.ts';
import * as sizeHooks from '../hooks/use-is-larger-than-phone.ts';
import { CostBreakdownView } from './cost-breakdown-view.tsx';

describe('<CostBreakdownView />', () => {
  beforeEach(() => {
    vi.spyOn(carryItemHooks, 'useCarryItems').mockReturnValue({
      carryItems: [
        {
          id: 'item-1',
          name: 'Knife',
          carryCount: 5,
          color: 'blue',
          cost: 100,
          customFields: [{ name: 'Brand', value: 'Benchmade' }],
          createdAt: '2026-01-01T00:00:00.000Z'
        },
        {
          id: 'item-2',
          name: 'Light',
          carryCount: 0,
          color: 'green',
          cost: 50,
          customFields: [{ name: 'Brand', value: 'Surefire' }],
          createdAt: '2026-02-01T00:00:00.000Z'
        },
        {
          id: 'item-3',
          name: 'Pen',
          carryCount: 2,
          color: 'gray',
          createdAt: '2026-03-01T00:00:00.000Z'
        }
      ],
      createCarryItem: vi.fn(),
      updateCarryItem: vi.fn(),
      deleteCarryItem: vi.fn()
    });
  });

  it('reports purchase cost, concentration, and cost coverage', async () => {
    renderWithContext(<CostBreakdownView />);

    expect(
      screen.getByRole('heading', { name: 'Cost Breakdown' })
    ).toBeVisible();
    await waitFor(() => {
      expect(screen.getByText('Total Cost')).toBeVisible();
    });
    expect(
      within(screen.getByRole('group', { name: 'Total Cost' })).getByText(
        '$150'
      )
    ).toBeVisible();
    expect(screen.getByText('Highest Cost')).toBeVisible();
    expect(screen.getByText('Top 3 Share')).toBeVisible();
    expect(screen.getByText('100%')).toBeVisible();
    expect(screen.getByText('2 of 3')).toBeVisible();
    expect(screen.getByText('1 missing cost')).toBeVisible();
  });

  it('withholds dashboard content while carry items load', () => {
    vi.spyOn(carryItemHooks, 'useCarryItems').mockReturnValue({
      carryItems: undefined,
      createCarryItem: vi.fn(),
      updateCarryItem: vi.fn(),
      deleteCarryItem: vi.fn()
    });

    renderWithContext(<CostBreakdownView />);

    expect(
      screen.getByRole('heading', { name: 'Cost Breakdown' })
    ).toBeVisible();
    expect(
      screen.queryByText('Recorded purchase cost')
    ).not.toBeInTheDocument();
    expect(screen.queryByText('0 of 0')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('checkbox', { name: 'Items' })
    ).not.toBeInTheDocument();
  });

  it('groups recorded purchase cost by a custom field', async () => {
    const user = userEvent.setup();
    renderWithContext(<CostBreakdownView />);

    await user.click(screen.getByRole('checkbox', { name: 'Brand' }));

    expect(
      screen.getByText('Ranked by recorded purchase cost for Brand')
    ).toBeVisible();
    expect(screen.getAllByText('Benchmade')).toHaveLength(4);
    expect(screen.getAllByText('Surefire')).toHaveLength(3);
  });

  it('shows cumulative collection cost over time', async () => {
    renderWithContext(<CostBreakdownView />);

    await waitFor(() => {
      expect(
        screen.getByText(
          'Cumulative recorded cost over time'
        )
      ).toBeVisible();
    });
    const detail = screen.getByRole('region', { name: /Cost on / });
    expect(within(detail).getByText('Total cost')).toBeVisible();
    expect(within(detail).getByText('$150')).toBeVisible();
    expect(
      within(detail).queryByRole('group', { name: 'Timeline total' })
    ).not.toBeInTheDocument();
  });

  it('groups cumulative cost over time by the selected custom field', async () => {
    const user = userEvent.setup();
    renderWithContext(<CostBreakdownView />);

    await user.click(screen.getByRole('checkbox', { name: 'Brand' }));

    expect(
      screen.getByText('Cumulative recorded cost by Brand')
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Benchmade' }));

    expect(screen.getByRole('button', { name: 'Benchmade' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await user.click(screen.getByRole('button', { name: 'Benchmade' }));

    expect(screen.getByRole('button', { name: 'Benchmade' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );

    await user.click(screen.getByRole('checkbox', { name: 'Items' }));

    expect(
      screen.getByText('Cumulative recorded cost over time')
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Benchmade' })
    ).not.toBeInTheDocument();
  });

  it('shows every nonzero group in the latest mobile chart breakdown', async () => {
    const user = userEvent.setup();

    renderWithContext(<CostBreakdownView />);
    await user.click(screen.getByRole('checkbox', { name: 'Brand' }));

    await waitFor(() => {
      expect(
        screen.getByRole('region', { name: /Cost on / })
      ).toBeVisible();
    });
    const detail = screen.getByRole('region', { name: /Cost on / });
    expect(within(detail).getByText('Benchmade')).toBeVisible();
    expect(within(detail).getByText('Surefire')).toBeVisible();
    expect(within(detail).getByText('Total')).toBeVisible();
    expect(within(detail).getByText('$150')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Benchmade' }));

    const selectedDetail = screen.getByRole('region', { name: /Cost on / });
    expect(within(selectedDetail).getByText('Benchmade')).toBeVisible();
    expect(within(selectedDetail).queryByText('Surefire')).not.toBeInTheDocument();
  });

  it('updates the mobile breakdown for a chart date until dismissed', async () => {
    const user = userEvent.setup();
    const getBoundingClientRect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, 0, 400, 300));

    renderWithContext(<CostBreakdownView />);
    await user.click(screen.getByRole('checkbox', { name: 'Brand' }));
    await user.pointer({
      target: screen.getByRole('application', {
        name: 'Collection cost over time'
      }),
      coords: { x: 200, y: 50 }
    });

    await waitFor(() => {
      expect(
        screen.getByRole('region', { name: 'Cost on Dec 31, 2025' })
      ).toBeVisible();
    });

    await user.click(screen.getByText('Purchase Cost Distribution'));

    await waitFor(() => {
      expect(
        screen.getByRole('region', { name: 'Cost on Jan 31, 2026' })
      ).toBeVisible();
    });
    getBoundingClientRect.mockRestore();
  });

  it('combines costs recorded on the same day into one mobile breakdown date', async () => {
    const user = userEvent.setup();
    vi.spyOn(carryItemHooks, 'useCarryItems').mockReturnValue({
      carryItems: [
        {
          id: 'item-1',
          name: 'Knife',
          carryCount: 0,
          color: 'blue',
          cost: 100,
          customFields: [{ name: 'Brand', value: 'Benchmade' }],
          createdAt: '2026-01-01T12:00:00.000Z'
        },
        {
          id: 'item-2',
          name: 'Light',
          carryCount: 0,
          color: 'green',
          cost: 50,
          customFields: [{ name: 'Brand', value: 'Surefire' }],
          createdAt: '2026-01-01T18:00:00.000Z'
        }
      ],
      createCarryItem: vi.fn(),
      updateCarryItem: vi.fn(),
      deleteCarryItem: vi.fn()
    });

    renderWithContext(<CostBreakdownView />);
    await user.click(screen.getByRole('checkbox', { name: 'Brand' }));

    const detail = screen.getByRole('region', { name: /Cost on / });
    expect(within(detail).getByText('Benchmade')).toBeVisible();
    expect(within(detail).getByText('Surefire')).toBeVisible();
    expect(
      within(detail).getByRole('group', { name: 'Timeline total' })
    ).toHaveTextContent('$150');
  });

  it('uses the desktop timeline layout without the mobile breakdown panel', async () => {
    const user = userEvent.setup();
    vi.spyOn(sizeHooks, 'useIsLargerThanPhone').mockReturnValue(true);

    renderWithContext(<CostBreakdownView />);
    await user.click(screen.getByRole('checkbox', { name: 'Brand' }));

    expect(screen.getByRole('button', { name: 'Benchmade' })).toBeVisible();
    expect(screen.queryByRole('region', { name: /Cost on / })).not.toBeInTheDocument();
  });

  it('excludes costs with invalid added dates from the timeline', () => {
    vi.spyOn(carryItemHooks, 'useCarryItems').mockReturnValue({
      carryItems: [
        {
          id: 'item-1',
          name: 'Knife',
          carryCount: 0,
          color: 'blue',
          cost: 100,
          createdAt: 'invalid-date'
        }
      ],
      createCarryItem: vi.fn(),
      updateCarryItem: vi.fn(),
      deleteCarryItem: vi.fn()
    });

    renderWithContext(<CostBreakdownView />);

    expect(
      screen.getByText(
        'Add costs to items to see your collection grow over time.'
      )
    ).toBeInTheDocument();
  });

  it('warns from multi-value field data, even when the item has no cost', async () => {
    const user = userEvent.setup();
    vi.spyOn(carryItemHooks, 'useCarryItems').mockReturnValue({
      carryItems: [
        {
          id: 'item-1',
          name: 'Knife',
          carryCount: 0,
          color: 'blue',
          customFields: [
            { name: 'Steel', value: 'M390' },
            { name: 'Steel', value: '20CV' }
          ],
          createdAt: '2026-01-01T00:00:00.000Z'
        }
      ],
      createCarryItem: vi.fn(),
      updateCarryItem: vi.fn(),
      deleteCarryItem: vi.fn()
    });

    renderWithContext(<CostBreakdownView />);
    await user.click(screen.getByRole('checkbox', { name: 'Steel' }));

    await waitFor(() => {
      expect(
        screen.getByText(
          'Items with multiple Steel values are included in each matching group.'
        )
      ).toBeVisible();
    });
  });

  it('explains how to begin when no item has a cost', () => {
    vi.spyOn(carryItemHooks, 'useCarryItems').mockReturnValue({
      carryItems: [],
      createCarryItem: vi.fn(),
      updateCarryItem: vi.fn(),
      deleteCarryItem: vi.fn()
    });

    renderWithContext(<CostBreakdownView />);

    expect(
      screen.getAllByText(
        'Add costs to items to see how your purchase cost is allocated.'
      )
    ).not.toHaveLength(0);
    expect(
      screen.getByText(
        'Add costs to items to see your collection grow over time.'
      )
    ).toBeInTheDocument();
  });
});
