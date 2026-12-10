import { Box, Group, Stack, Text } from '@mantine/core';
import dayjs from 'dayjs';
import {
  Area,
  AreaChart as ReAreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps
} from 'recharts';

type CostTimelineSeries = {
  dataKey: string;
  name: string;
  color: string;
};

export type CostTimelinePoint = { date: number } & Record<string, number>;

const fromCents = (value: number) => value / 100;

const CostTimelineTooltip = ({
  active,
  label,
  payload,
  series,
  formatCurrency
}: TooltipContentProps & {
  series: CostTimelineSeries[];
  formatCurrency: (value: number) => string;
}) => {
  if (!active || payload.length === 0) {
    return null;
  }

  const points = payload
    .filter(({ value }) => Number(value) > 0)
    .toSorted(
      (a, b) =>
        series.findIndex(({ name }) => name === String(b.name)) -
        series.findIndex(({ name }) => name === String(a.name))
    );

  return (
    <Box
      p="xs"
      bg="white"
      c="black"
      style={{ border: '1px solid var(--mantine-color-gray-4)', minWidth: 220 }}
    >
      <Text fw={600} mb={4}>
        {dayjs(Number(label)).format('MMM D, YYYY')}
      </Text>
      <Stack gap={3}>
        {points.map((point) => (
          <Group
            key={String(point.name)}
            justify="space-between"
            gap="md"
            wrap="nowrap"
          >
            <Group gap={6} wrap="nowrap">
              <Box
                w={8}
                h={8}
                style={{
                  backgroundColor: point.color,
                  borderRadius: '50%',
                  flexShrink: 0
                }}
              />
              <Text size="sm">{point.name}</Text>
            </Group>
            <Text size="sm" fw={600} style={{ whiteSpace: 'nowrap' }}>
              {formatCurrency(fromCents(Number(point.value)))}
            </Text>
          </Group>
        ))}
      </Stack>
    </Box>
  );
};

export const CostOverTimeChart = ({
  points,
  series,
  selectedSeriesId,
  isLargerThanPhone,
  formatCurrency,
  formatCompactCurrency,
  onSelectDate
}: {
  points: CostTimelinePoint[];
  series: CostTimelineSeries[];
  selectedSeriesId: string | null;
  isLargerThanPhone: boolean;
  formatCurrency: (value: number) => string;
  formatCompactCurrency: (value: number) => string;
  onSelectDate?: (date: number) => void;
}) => {
  const visibleSeries = series.filter(
    ({ dataKey }) => !selectedSeriesId || dataKey === selectedSeriesId
  );

  const formatYAxisTick = isLargerThanPhone
    ? formatCurrency
    : formatCompactCurrency;
  const selectDate = ({
    activeLabel
  }: {
    activeLabel: number | string | undefined;
  }) => {
    if (!isLargerThanPhone && typeof activeLabel === 'number') {
      onSelectDate?.(activeLabel);
    }
  };

  if (points.length === 0) {
    return (
      <Box
        h={isLargerThanPhone ? 360 : 300}
        display="flex"
        style={{ alignItems: 'center', justifyContent: 'center' }}
      >
        <Text size="sm" c="dimmed" ta="center">
          Add costs to items to see your collection grow over time.
        </Text>
      </Box>
    );
  }

  return (
    <Box h={isLargerThanPhone ? 360 : 300}>
      <ReAreaChart
        responsive
        aria-label="Collection cost over time"
        data={points}
        style={{ width: '100%', height: '100%' }}
        margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
        onClick={selectDate}
        onMouseMove={selectDate}
        onTouchMove={selectDate}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.10)" />
        <XAxis
          dataKey="date"
          type="number"
          scale="time"
          domain={[points[0].date, points[points.length - 1].date]}
          tickFormatter={(value: number) => dayjs(value).format('MMM D')}
          minTickGap={32}
        />
        <YAxis
          width="auto"
          axisLine={false}
          tickFormatter={(value: number) => formatYAxisTick(fromCents(value))}
        />
        <Tooltip
          isAnimationActive={false}
          allowEscapeViewBox={{ x: false, y: true }}
          content={
            isLargerThanPhone
              ? (props) => (
                  <CostTimelineTooltip
                    {...props}
                    series={visibleSeries}
                    formatCurrency={formatCurrency}
                  />
                )
              : () => null
          }
          wrapperStyle={{ zIndex: 10000 }}
        />
        {series.map((currentSeries) => (
          <Area
            key={currentSeries.dataKey}
            dataKey={currentSeries.dataKey}
            name={currentSeries.name}
            stackId="cost"
            stroke={currentSeries.color}
            strokeWidth={2.4}
            fill={currentSeries.color}
            dot={false}
            activeDot={{ r: 5 }}
            hide={
              selectedSeriesId !== null &&
              currentSeries.dataKey !== selectedSeriesId
            }
          />
        ))}
      </ReAreaChart>
    </Box>
  );
};
