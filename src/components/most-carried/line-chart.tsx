import {
  Group,
  ActionIcon,
  Text,
  SegmentedControl,
  Box,
  Flex
} from '@mantine/core';
import dayjs from 'dayjs';
import randomColor from 'randomcolor';
import { useState, type ReactNode } from 'react';
import {
  LineChart as ReLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';

import {
  useCarriesOverTime,
  type ChartMode
} from '../../hooks/use-carries-over-time.ts';

import type { CustomFields } from '../../db/db.ts';

type ItemData = {
  id: string;
  name: string;
  color: string;
  customFields?: CustomFields;
};

type MultiItemLineChartProps = {
  data: ItemData[];
  selectedSeriesIds?: string[];
  selectedTagField?: string | null;
  metric?: 'carries' | 'items';
  controlsRightSection?: ReactNode;
};

type CarryDataPoint = {
  id: string;
  carryItemId: string;
  name: string;
  color: string;
  date: Date;
};

const PERIOD_LOOK_BACK = 7;

const getBucketInfo = (date: Date, mode: ChartMode) => {
  let d = dayjs(date).startOf('day');

  switch (mode) {
    case 'week':
      d = d.startOf('week');
      break;

    case 'month':
      d = d.startOf('month');
      break;

    case 'year':
      d = d.startOf('year');
      break;
  }

  const key = d.format('YYYY-MM-DD');
  return { key, startMs: d.valueOf() };
};

const bucketAll = (
  points: CarryDataPoint[],
  mode: ChartMode,
  metric: 'carries' | 'items'
) => {
  if (!points.length) {
    return [];
  }

  const buckets = new Map<string, Record<string, number>>();
  const countedItems = new Set<string>();

  for (const p of points) {
    const { key, startMs } = getBucketInfo(p.date, mode);

    if (!buckets.has(key)) {
      buckets.set(key, { date: startMs });
    }

    const countedItemKey = `${key}:${p.name}:${p.carryItemId}`;
    if (metric === 'items' && countedItems.has(countedItemKey)) {
      continue;
    }

    countedItems.add(countedItemKey);
    const row = buckets.get(key)!;
    row[p.name] = (row[p.name] ?? 0) + 1;
  }

  return Array.from(buckets.values()).sort((a, b) => a.date - b.date);
};

const extractSeriesColors = (points: CarryDataPoint[]) => {
  const map = new Map<string, string>();
  for (const p of points) {
    if (!map.has(p.name)) {
      map.set(p.name, p.color);
    }
  }
  return map;
};

const formatXAxisTick = (value: number, mode: ChartMode) => {
  const d = dayjs(value);

  if (mode === 'day' || mode === 'week') {
    return d.format('MMM D');
  }

  if (mode === 'month') {
    return d.format('MMM YY');
  }

  return d.format('YYYY');
};

const formatTooltipLabel = (value: number, mode: ChartMode) => {
  const d = dayjs(value);

  if (mode === 'day') {
    return d.format('MMM D');
  }

  if (mode === 'week') {
    return `Week of ${d.format('MMM D, YYYY')}`;
  }

  if (mode === 'month') {
    return d.format('MMMM YYYY');
  }

  return d.format('YYYY');
};

export const LineChart = ({
  data,
  selectedSeriesIds,
  selectedTagField,
  metric = 'carries',
  controlsRightSection
}: MultiItemLineChartProps) => {
  const [mode, setMode] = useState<ChartMode>('week');
  const [page, setPage] = useState(0);
  const carriesOverTime = useCarriesOverTime(mode, PERIOD_LOOK_BACK, page);
  const itemById = new Map(data.map((item) => [item.id, item]));
  const selectedIdSet = new Set(selectedSeriesIds ?? []);

  const points: CarryDataPoint[] | undefined = carriesOverTime?.flatMap(
    (cot) => {
      const item = itemById.get(cot.carryItemId);
      const date = dayjs(cot.createdAt).toDate();

      if (!selectedTagField) {
        const point = {
          id: cot.carryItemId,
          carryItemId: cot.carryItemId,
          name: item ? item.name : 'Unknown Item',
          date,
          color: item ? item.color : '#888888'
        };

        return selectedIdSet.has(point.id) ? [point] : [];
      }

      if (!item?.customFields) {
        return [];
      }

      return item.customFields
        .filter((customField) => customField.name === selectedTagField)
        .map((customField) => ({
          id: customField.value,
          carryItemId: cot.carryItemId,
          name: customField.value,
          date,
          color: randomColor({
            seed: `${selectedTagField}::${customField.value}`
          })
        }))
        .filter((point) => selectedIdSet.has(point.id));
    }
  );

  if (!points) {
    return;
  }

  const seriesColors = extractSeriesColors(points);
  const seriesNames = Array.from(seriesColors.keys());
  const buckets = bucketAll(points, mode, metric).map((row) => {
    const next = { ...row };
    for (const name of seriesNames) {
      // use explicit assignment with ?? instead of ??= for react compiler compatibility
      next[name] = next[name] ?? 0;
    }
    return next;
  });

  const ticks = buckets.map((row) => row.date);

  const maxYValue = buckets.reduce(
    (max, bucket) =>
      seriesNames.reduce(
        (innerMax, name) => Math.max(innerMax, bucket[name] ?? 0),
        max
      ),
    0
  );
  const digitCount = String(maxYValue).length;
  const yAxisWidth = Math.max(26, digitCount * 15);

  const canGoOlder = buckets.length > 0;
  const canGoNewer = page >= 1;

  const handleOlder = () => setPage((p) => p + 1);
  const handleNewer = () => setPage((p) => p - 1);

  const rangeLabel = buckets.length
    ? `${dayjs(buckets[0].date).format(
        mode === 'year' ? 'MMM D, YYYY' : 'MMM D'
      )} - ${dayjs(buckets[buckets.length - 1].date).format(
        mode === 'year' ? 'MMM D, YYYY' : 'MMM D'
      )}`
    : '';

  return (
    <Flex direction="column" w="100%" h="100%">
      <Group justify="space-between" align="center" mb={4} gap="xs">
        <ActionIcon
          size="sm"
          variant="subtle"
          aria-label="Older period"
          onClick={handleOlder}
          disabled={!canGoOlder}
        >
          ←
        </ActionIcon>

        <Text size="xs" c="dimmed" ta="center" style={{ flex: 1 }}>
          {rangeLabel || 'No data'}
        </Text>

        <ActionIcon
          size="sm"
          variant="subtle"
          aria-label="Newer period"
          onClick={handleNewer}
          disabled={!canGoNewer}
        >
          →
        </ActionIcon>
      </Group>

      <Box style={{ flex: 1, minHeight: 0 }}>
        <ReLineChart
          responsive
          data={buckets}
          style={{
            width: '100%',
            height: '100%',
            aspectRatio: 1.6
          }}
          margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(255,255,255,0.10)"
          />

          <XAxis
            dataKey="date"
            type="number"
            scale="time"
            domain={
              ticks.length
                ? [ticks[0], ticks[ticks.length - 1]]
                : ['auto', 'auto']
            }
            ticks={ticks}
            tickFormatter={(v: number) => formatXAxisTick(v, mode)}
          />

          <YAxis
            width={yAxisWidth}
            axisLine={false}
            allowDecimals={false}
            domain={[0, maxYValue]}
          />

          <Tooltip
            isAnimationActive={false}
            labelFormatter={(v) => formatTooltipLabel(Number(v), mode)}
            itemSorter={({ value }) => -Number(value ?? 0)}
            labelStyle={{ color: 'var(--mantine-color-dimmed)' }}
            wrapperStyle={{ zIndex: 10000 }}
            formatter={(value, name) => {
              if (value === 0) {
                return null;
              }
              return [value, name];
            }}
          />

          {seriesNames.map((name) => (
            <Line
              connectNulls
              key={name}
              type="monotone"
              dataKey={name}
              name={name}
              stroke={seriesColors.get(name)}
              strokeWidth={2.4}
              dot={{ r: 3, 'aria-label': 'line-chart-dot' }}
              activeDot={{ r: 5 }}
            />
          ))}
        </ReLineChart>
        {selectedSeriesIds?.length === 0 && (
          <Flex
            align="center"
            justify="center"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none'
            }}
          >
            <Text size="sm" c="dimmed" ta="center">
              Choose at least one series to plot.
            </Text>
          </Flex>
        )}
      </Box>
      <Group justify="center" align="center" gap="xs" mb="sm" wrap="nowrap">
        <SegmentedControl
          value={mode}
          onChange={(value) => {
            setMode(value);
            setPage(0);
          }}
          data={[
            { label: 'Day', value: 'day' },
            { label: 'Week', value: 'week' },
            { label: 'Month', value: 'month' },
            { label: 'Year', value: 'year' }
          ]}
          size="xs"
          color="blue"
        />
        {controlsRightSection}
      </Group>
    </Flex>
  );
};
