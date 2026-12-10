import {
  Box,
  Card,
  Chip,
  Group,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  Title,
  UnstyledButton
} from '@mantine/core';
import dayjs from 'dayjs';
import { motion } from 'motion/react';
import randomColor from 'randomcolor';
import { useEffect, useRef, useState } from 'react';

import { ResponsiveScrollArea } from './common/responsive-scroll-area.tsx';
import {
  CostOverTimeChart,
  type CostTimelinePoint
} from './cost-breakdown/cost-over-time-chart.tsx';
import { PieChart } from './most-carried/pie-chart.tsx';
import { useCarryItems, type CarryItem } from '../hooks/use-carry-items.ts';
import { useIsLargerThanPhone } from '../hooks/use-is-larger-than-phone.ts';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0
});

const compactCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1
});

type ValueGroup = {
  id: string;
  name: string;
  costCents: number;
  itemCount: number;
  color: string;
};

const formatCurrency = (value: number) => currencyFormatter.format(value);
const formatCompactCurrency = (value: number) =>
  compactCurrencyFormatter.format(value);
const toCents = (value: number) => Math.round(value * 100);
const fromCents = (value: number) => value / 100;

const MetricCard = ({
  label,
  value,
  detail
}: {
  label: string;
  value: string;
  detail?: string;
}) => (
  <Card withBorder radius="md" padding="md" role="group" aria-label={label}>
    <Text size="xs" tt="uppercase" fw={700} c="dimmed">
      {label}
    </Text>
    <Text
      fw={700}
      fz="xl"
      mt={4}
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {value}
    </Text>
    {detail && (
      <Text size="xs" c="dimmed" mt={2}>
        {detail}
      </Text>
    )}
  </Card>
);

export const CostBreakdownView = () => {
  const { carryItems: liveCarryItems } = useCarryItems();
  const carryItems: CarryItem[] | undefined = liveCarryItems;
  const isLargerThanPhone = useIsLargerThanPhone();
  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [selectedTimelineGroupId, setSelectedTimelineGroupId] = useState<
    string | null
  >(null);
  const [selectedTimelineDate, setSelectedTimelineDate] = useState<number | null>(
    null
  );
  const timelineGroupButtonRefs = useRef<
    Record<string, HTMLButtonElement | null>
  >({});
  const timelineChartRef = useRef<HTMLDivElement>(null);
  const timelineSeriesScrollRef = useRef<HTMLDivElement>(null);
  const isLoading = carryItems === undefined;
  const items = carryItems ?? [];
  const itemsWithCost = items.filter((item) => item.cost !== undefined);
  const totalCostCents = itemsWithCost.reduce(
    (total, item) => total + toCents(item.cost!),
    0
  );
  const totalValue = fromCents(totalCostCents);
  const customFieldNames = Array.from(
    new Set(
      items.flatMap((item) => item.customFields?.map(({ name }) => name) ?? [])
    )
  ).toSorted();
  const getGroupValues = (item: CarryItem) =>
    selectedField
      ? Array.from(
          new Set(
            item.customFields
              ?.filter(({ name }) => name === selectedField)
              .map(({ value }) => value)
          )
        )
      : ['total'];

  const groups = selectedField
    ? Object.values(
        itemsWithCost.reduce<Record<string, ValueGroup>>((result, item) => {
          getGroupValues(item).forEach((value) => {
            const previous = result[value] ?? {
              id: value,
              name: value,
              costCents: 0,
              itemCount: 0,
              color: randomColor({ seed: `${selectedField}::${value}` })
            };
            result[value] = {
              ...previous,
              costCents: previous.costCents + toCents(item.cost!),
              itemCount: previous.itemCount + 1
            };
          });

          return result;
        }, {})
      )
    : itemsWithCost.map((item) => ({
        id: item.id,
        name: item.name,
        costCents: toCents(item.cost!),
        itemCount: 1,
        color: item.color
      }));
  const sortedGroups = groups.toSorted((a, b) => b.costCents - a.costCents);
  const timelineGroups = selectedField ? sortedGroups : [];
  const timelineSeries = selectedField
    ? timelineGroups.map((group, index) => ({
        dataKey: `series-${index}`,
        name: group.name,
        color: group.color
      }))
    : [{ dataKey: 'series-0', name: 'Total cost', color: 'blue' }];
  const timelineSeriesByGroupId = new Map(
    selectedField
      ? timelineGroups.map((group, index) => [group.id, timelineSeries[index]])
      : []
  );
  const datedItemsWithCost = itemsWithCost
    .map((item) => ({ item, date: dayjs(item.createdAt).startOf('day') }))
    .filter(({ date }) => date.isValid())
    .toSorted(
      ({ date: dateA }, { date: dateB }) => dateA.valueOf() - dateB.valueOf()
    );
  const timeline = datedItemsWithCost.reduce<{
    points: CostTimelinePoint[];
    costs: Record<string, number>;
  }>(
    (result, { item, date }) => {
      getGroupValues(item).forEach((groupValue) => {
        const dataKey = selectedField
          ? timelineSeriesByGroupId.get(groupValue)!.dataKey
          : 'series-0';

        result.costs[dataKey] += toCents(item.cost!);
      });

      const timestamp = date.valueOf();
      const previousPoint = result.points.at(-1);

      if (previousPoint?.date === timestamp) {
        Object.assign(previousPoint, result.costs);
      } else {
        result.points.push({ date: timestamp, ...result.costs });
      }
      return result;
    },
    {
      points: [],
      costs: Object.fromEntries(
        timelineSeries.map(({ dataKey }) => [dataKey, 0])
      )
    }
  );
  const costTimelinePoints = timeline.points;
  const latestTimelinePoint = costTimelinePoints.at(-1);
  const displayedTimelinePoint =
    costTimelinePoints.find(({ date }) => date === selectedTimelineDate) ??
    latestTimelinePoint;
  const visibleTimelineSeries = timelineSeries.filter(
    ({ dataKey }) =>
      !selectedTimelineGroupId || dataKey === selectedTimelineGroupId
  );
  const displayedTimelineTotalCents = displayedTimelinePoint
    ? visibleTimelineSeries.reduce(
        (total, { dataKey }) => total + Number(displayedTimelinePoint[dataKey]),
        0
      )
    : 0;
  const largestAllocation = sortedGroups.at(0);

  const topThreeCostCents = sortedGroups
    .slice(0, 3)
    .reduce((total, group) => total + group.costCents, 0);
  const topThreePercentage = totalCostCents
    ? (topThreeCostCents / totalCostCents) * 100
    : 0;

  const hasMultipleValuesForSelectedField =
    selectedField !== null &&
    items.some((item) => getGroupValues(item).length > 1);

  useEffect(() => {
    if (!selectedTimelineDate) {
      return;
    }

    const dismissTimelineDate = (event: PointerEvent) => {
      if (!timelineChartRef.current?.contains(event.target as Node)) {
        setSelectedTimelineDate(null);
      }
    };

    document.addEventListener('pointerdown', dismissTimelineDate);
    return () => document.removeEventListener('pointerdown', dismissTimelineDate);
  }, [selectedTimelineDate]);

  return (
    <ResponsiveScrollArea>
      <Stack gap="lg" pb="xl">
        <Box>
          <Title order={3}>Cost Breakdown</Title>
        </Box>

        {!isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <Stack gap="lg">
              <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
                <MetricCard
                  label="Total Cost"
                  value={formatCurrency(totalValue)}
                />
                <MetricCard
                  label="Highest Cost"
                  value={
                    largestAllocation
                      ? formatCurrency(fromCents(largestAllocation.costCents))
                      : '—'
                  }
                  detail={largestAllocation?.name ?? 'No recorded costs'}
                />
                <MetricCard
                  label="Top 3 Share"
                  value={totalValue ? `${topThreePercentage.toFixed(0)}%` : '—'}
                  detail="Of recorded purchase cost"
                />
                <MetricCard
                  label="Cost coverage"
                  value={`${itemsWithCost.length} of ${items.length}`}
                  detail={`${items.length - itemsWithCost.length} missing cost`}
                />
              </SimpleGrid>

              <Group gap="xs" wrap="wrap">
                <Chip
                  size="xs"
                  checked={selectedField === null}
                  onChange={() => {
                    setSelectedField(null);
                    setSelectedTimelineGroupId(null);
                    setSelectedTimelineDate(null);
                  }}
                  variant="light"
                >
                  Items
                </Chip>
                {customFieldNames.map((name) => (
                  <Chip
                    key={name}
                    size="xs"
                    checked={selectedField === name}
                    onChange={(checked) => {
                        setSelectedField(checked ? name : null);
                        setSelectedTimelineGroupId(null);
                        setSelectedTimelineDate(null);
                    }}
                    variant="light"
                  >
                    {name}
                  </Chip>
                ))}
              </Group>

              <Card
                withBorder
                radius="md"
                padding="md"
                style={{ overflow: 'visible' }}
              >
                <Stack gap="sm">
                  <Box>
                    <Text fw={600}>Cost Over Time</Text>
                    <Text size="sm" c="dimmed">
                      {selectedField
                        ? `Cumulative recorded cost by ${selectedField}`
                        : 'Cumulative recorded cost over time'}
                    </Text>
                  </Box>
                  <Box ref={timelineChartRef}>
                    <CostOverTimeChart
                      points={costTimelinePoints}
                      series={timelineSeries}
                      selectedSeriesId={selectedTimelineGroupId}
                      isLargerThanPhone={isLargerThanPhone}
                      formatCurrency={formatCurrency}
                      formatCompactCurrency={formatCompactCurrency}
                      onSelectDate={setSelectedTimelineDate}
                    />
                  </Box>
                  {selectedField && (
                    <Box
                      ref={timelineSeriesScrollRef}
                      aria-label="Timeline series"
                      style={{
                        overflowX: isLargerThanPhone ? undefined : 'auto',
                        scrollBehavior: 'smooth',
                        WebkitOverflowScrolling: 'touch'
                      }}
                    >
                      <Group
                        gap="md"
                        wrap={isLargerThanPhone ? 'wrap' : 'nowrap'}
                        style={{ width: isLargerThanPhone ? undefined : 'max-content' }}
                      >
                        {timelineSeries.map((series) => (
                        <UnstyledButton
                          key={series.dataKey}
                          ref={(element) => {
                            timelineGroupButtonRefs.current[series.dataKey] =
                              element;
                          }}
                          onClick={() => {
                            const isSelecting =
                              selectedTimelineGroupId !== series.dataKey;

                            setSelectedTimelineGroupId(
                              isSelecting ? series.dataKey : null
                            );

                            if (!isLargerThanPhone && isSelecting) {
                              const button =
                                timelineGroupButtonRefs.current[series.dataKey];
                              const container = timelineSeriesScrollRef.current;

                              if (button && container) {
                                container.scrollLeft = Math.max(
                                  0,
                                  button.offsetLeft -
                                    (container.clientWidth - button.offsetWidth) / 2
                                );
                              }
                            }
                          }}
                          aria-pressed={
                            selectedTimelineGroupId === series.dataKey
                          }
                          style={{
                            minHeight: isLargerThanPhone ? undefined : 44,
                            paddingInline: isLargerThanPhone ? undefined : 4,
                            opacity:
                              selectedTimelineGroupId &&
                              selectedTimelineGroupId !== series.dataKey
                                ? 0.45
                                : 1
                          }}
                        >
                          <Group gap={6} wrap="nowrap">
                            <Box
                              w={8}
                              h={8}
                              style={{
                                backgroundColor: series.color,
                                borderRadius: '50%'
                              }}
                            />
                            <Text size="xs" c="dimmed">
                              {series.name}
                            </Text>
                          </Group>
                        </UnstyledButton>
                        ))}
                      </Group>
                    </Box>
                  )}
                  {!isLargerThanPhone && displayedTimelinePoint && (
                    <Card
                      withBorder
                      padding="sm"
                      radius="sm"
                      role="region"
                      aria-label={`Cost on ${dayjs(displayedTimelinePoint.date).format('MMM D, YYYY')}`}
                    >
                      <Stack gap="xs">
                        <Text fw={600} size="sm">
                          Cost on {dayjs(displayedTimelinePoint.date).format('MMM D, YYYY')}
                        </Text>
                        <Box>
                          <Stack gap={4}>
                            {visibleTimelineSeries
                              .toReversed()
                              .filter(
                                ({ dataKey }) =>
                                  Number(displayedTimelinePoint[dataKey]) > 0
                              )
                              .map((series) => (
                                <Group
                                  key={series.dataKey}
                                  justify="space-between"
                                  wrap="nowrap"
                                  gap="sm"
                                >
                                  <Group gap={6} wrap="nowrap">
                                    <Box
                                      w={8}
                                      h={8}
                                      style={{
                                        backgroundColor: series.color,
                                        borderRadius: '50%',
                                        flexShrink: 0
                                      }}
                                    />
                                    <Text size="sm">{series.name}</Text>
                                  </Group>
                                  <Text
                                    size="sm"
                                    fw={600}
                                    style={{ whiteSpace: 'nowrap' }}
                                  >
                                    {formatCurrency(
                                      fromCents(
                                        Number(displayedTimelinePoint[series.dataKey])
                                      )
                                    )}
                                  </Text>
                                </Group>
                              ))}
                          </Stack>
                        </Box>
                        {selectedField && !selectedTimelineGroupId && (
                          <Group
                            role="group"
                            aria-label="Timeline total"
                            justify="space-between"
                            pt="xs"
                            style={{
                              borderTop:
                                '1px solid var(--mantine-color-default-border)'
                            }}
                          >
                            <Text size="sm" fw={700}>
                              Total
                            </Text>
                            <Text size="sm" fw={700}>
                              {formatCurrency(
                                fromCents(displayedTimelineTotalCents)
                              )}
                            </Text>
                          </Group>
                        )}
                      </Stack>
                    </Card>
                  )}
                </Stack>
              </Card>

              <Card withBorder radius="md" padding="md">
                <Stack gap="sm">
                  <Box>
                    <Text fw={600}>Purchase Cost Distribution</Text>
                    <Text size="sm" c="dimmed">
                      {selectedField
                        ? `Recorded purchase cost by ${selectedField}`
                        : 'Recorded purchase cost by item'}
                    </Text>
                  </Box>
                  {hasMultipleValuesForSelectedField && (
                    <Text size="xs" c="dimmed">
                      Items with multiple {selectedField} values are included in
                      each matching group.
                    </Text>
                  )}
                  <Box h={isLargerThanPhone ? 360 : 300}>
                    <PieChart
                      data={sortedGroups.map((group) => ({
                        name: group.name,
                        value: fromCents(group.costCents),
                        color: group.color
                      }))}
                      valueFormatter={formatCurrency}
                    />
                  </Box>
                </Stack>
              </Card>

              <Card withBorder radius="md" padding="md">
                <Stack gap="sm">
                  <Box>
                    <Text fw={600}>Purchase Cost Allocation</Text>
                    <Text size="sm" c="dimmed">
                      {selectedField
                        ? `Ranked by recorded purchase cost for ${selectedField}`
                        : 'Ranked by recorded purchase cost'}
                    </Text>
                  </Box>
                  <Stack gap="xs">
                    {sortedGroups.map((group) => {
                      const percentage = totalCostCents
                        ? (group.costCents / totalCostCents) * 100
                        : 0;

                      return (
                        <Card
                          key={group.id}
                          withBorder
                          padding="sm"
                          radius="sm"
                        >
                          <Group justify="space-between" wrap="nowrap" gap="sm">
                            <Text fw={600} style={{ flex: 1, minWidth: 0 }}>
                              {group.name}
                            </Text>
                            <Text
                              fw={700}
                              style={{
                                fontVariantNumeric: 'tabular-nums',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {formatCurrency(fromCents(group.costCents))} ·{' '}
                              {percentage.toFixed(0)}%
                            </Text>
                          </Group>
                          <Progress
                            mt="xs"
                            value={percentage}
                            color={group.color}
                            size="lg"
                            radius="xl"
                            aria-label={`${group.name}: ${percentage.toFixed(0)}% of recorded purchase cost`}
                          />
                          <Text size="xs" c="dimmed" mt="sm">
                            {group.itemCount}{' '}
                            {group.itemCount === 1 ? 'item' : 'items'}
                          </Text>
                        </Card>
                      );
                    })}
                    {sortedGroups.length === 0 && (
                      <Text ta="center" c="dimmed" py="md">
                        Add costs to items to see how your purchase cost is
                        allocated.
                      </Text>
                    )}
                  </Stack>
                </Stack>
              </Card>
            </Stack>
          </motion.div>
        )}
      </Stack>
    </ResponsiveScrollArea>
  );
};
