import {
  ActionIcon,
  Box,
  Button,
  Drawer,
  Group,
  Select,
  Stack,
  Text
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import randomColor from 'randomcolor';
import { useState } from 'react';
import { TbAdjustmentsHorizontal } from 'react-icons/tb';

import { useCarryItems } from '../hooks/use-carry-items.ts';
import { useIsLargerThanPhone } from '../hooks/use-is-larger-than-phone.ts';
import { ResponsiveScrollArea } from './common/responsive-scroll-area.tsx';
import { CarryStatsTable } from './most-carried/carry-stats-table.tsx';
import { LineChart } from './most-carried/line-chart.tsx';
import { PieChart } from './most-carried/pie-chart.tsx';
import { SeriesPickerDrawer } from './most-carried/series-picker-drawer.tsx';

type Breakdown = 'item-carries' | 'field-carries' | 'field-items';

export const CarryStatsView = () => {
  const isLargerThanPhone = useIsLargerThanPhone();
  const { carryItems } = useCarryItems();
  const [viewMode, setViewMode] = useState<'distribution' | 'over-time'>(
    'distribution'
  );
  const [selectedTagField, setSelectedTagField] = useState<string | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<'carries' | 'items'>(
    'carries'
  );
  const [draftBreakdown, setDraftBreakdown] =
    useState<Breakdown>('item-carries');
  const [draftTagField, setDraftTagField] = useState<string | null>(null);
  const [draftViewMode, setDraftViewMode] = useState<
    'distribution' | 'over-time'
  >('distribution');
  const [statsSettingsOpened, statsSettings] = useDisclosure(false);
  const [
    seriesPickerOpened,
    { open: openSeriesPicker, close: closeSeriesPicker }
  ] = useDisclosure(false);
  const [selectedSeriesIds, setSelectedSeriesIds] = useState<string[] | null>(
    null
  );

  const customFieldNames = Array.from(
    new Set(
      carryItems?.flatMap((item) => item.customFields?.map((c) => c.name) ?? [])
    )
  ).toSorted();

  const itemData =
    carryItems?.map(({ id, name, carryCount, color, customFields }) => ({
      id,
      name,
      color,
      customFields,
      itemCount: 1,
      carryCount
    })) ?? [];
  const customFieldsData = Object.entries(
    (carryItems ?? []).reduce<
      Record<string, { itemCount: number; carryCount: number }>
    >((acc, item) => {
      const groupValues = new Set(
        item.customFields
          ?.filter((customField) => customField.name === selectedTagField)
          .map((customField) => customField.value)
      );

      groupValues.forEach((groupValue) => {
        const prev = acc[groupValue] ?? {
          itemCount: 0,
          carryCount: 0
        };

        acc[groupValue] = {
          itemCount: prev.itemCount + 1,
          carryCount: prev.carryCount + item.carryCount
        };
      });

      return acc;
    }, {})
  ).map(([name, { itemCount, carryCount }]) => ({
    id: name,
    name,
    itemCount,
    carryCount,
    color: randomColor({ seed: name })
  }));

  const isViewingDistribution = viewMode === 'distribution';
  const isViewingOverTime = viewMode === 'over-time';
  const isGroupingByItems = selectedTagField === null;
  const statsData = isGroupingByItems ? itemData : customFieldsData;
  const pieData = statsData.map((item) => ({
    ...item,
    value: selectedMetric === 'carries' ? item.carryCount : item.itemCount
  }));
  const sortedSeriesData = statsData.toSorted((a, b) =>
    selectedMetric === 'carries'
      ? b.carryCount - a.carryCount
      : b.itemCount - a.itemCount
  );
  const topSeriesIds = sortedSeriesData.slice(0, 5).map(({ id }) => id);
  const seriesIds = statsData.map(({ id }) => id);
  const visibleSeriesIdSet = new Set(seriesIds);
  const effectiveSelectedSeriesIds =
    selectedSeriesIds === null
      ? seriesIds
      : selectedSeriesIds.filter((id) => visibleSeriesIdSet.has(id));
  const groupingLabel = selectedTagField ?? 'Item';
  const metricLabel = selectedMetric === 'carries' ? 'Carries' : 'Items';
  const viewLabel = isViewingDistribution ? 'Distribution' : 'Over time';
  const isDraftFieldBreakdown = draftBreakdown !== 'item-carries';

  const openStatsSettings = () => {
    setDraftBreakdown(
      selectedTagField === null
        ? 'item-carries'
        : selectedMetric === 'carries'
          ? 'field-carries'
          : 'field-items'
    );
    setDraftTagField(selectedTagField);
    setDraftViewMode(viewMode);
    statsSettings.open();
  };

  const applyStatsSettings = () => {
    if (isDraftFieldBreakdown && draftTagField === null) {
      return;
    }

    setSelectedMetric(draftBreakdown === 'field-items' ? 'items' : 'carries');
    setSelectedTagField(
      draftBreakdown === 'item-carries' ? null : draftTagField
    );
    setViewMode(draftViewMode);
    statsSettings.close();
  };

  const toggleSelectedSeries = (seriesId: string) =>
    setSelectedSeriesIds((current) => {
      const base = current ?? seriesIds;

      return base.includes(seriesId)
        ? base.filter((id) => id !== seriesId)
        : [...base, seriesId];
    });

  return (
    <ResponsiveScrollArea>
      <Text mb="sm">Carry Stats:</Text>

      <Box mb="sm">
        <Group justify="space-between" align="center" wrap="nowrap">
          <Box>
            <Text fw={600}>
              {metricLabel} by {groupingLabel}
            </Text>
            <Text size="sm" c="dimmed">
              {viewLabel}
            </Text>
          </Box>
          <ActionIcon
            size="lg"
            variant="default"
            aria-label="Open stats settings"
            onClick={openStatsSettings}
          >
            <TbAdjustmentsHorizontal size={18} />
          </ActionIcon>
        </Group>
      </Box>

      <Box
        w="100%"
        h="100%"
        style={{
          aspectRatio: '1 / 1',
          maxWidth: '100%',
          maxHeight: isLargerThanPhone ? '50dvh' : undefined
        }}
      >
        {isViewingOverTime ? (
          <LineChart
            data={itemData}
            selectedSeriesIds={effectiveSelectedSeriesIds}
            selectedTagField={selectedTagField}
            metric={selectedMetric}
            controlsRightSection={
              <Button
                size="xs"
                variant="subtle"
                color="gray"
                leftSection={<TbAdjustmentsHorizontal size={14} />}
                onClick={openSeriesPicker}
              >
                Series ({effectiveSelectedSeriesIds.length})
              </Button>
            }
          />
        ) : (
          <PieChart
            data={pieData}
            valueFormatter={(value) =>
              `${value.toLocaleString('en-US')} ${
                selectedMetric === 'carries' ? 'carries' : 'items'
              }`
            }
          />
        )}
      </Box>

      <CarryStatsTable data={statsData} metric={selectedMetric} />

      <SeriesPickerDrawer
        opened={seriesPickerOpened}
        onClose={closeSeriesPicker}
        onShowAll={() => setSelectedSeriesIds(null)}
        onShowTopFive={() => setSelectedSeriesIds(topSeriesIds)}
        onClearSelection={() => setSelectedSeriesIds([])}
        items={sortedSeriesData}
        selectedItemIds={effectiveSelectedSeriesIds}
        onToggleItem={toggleSelectedSeries}
      />
      <Drawer
        opened={statsSettingsOpened}
        onClose={statsSettings.close}
        title="Stats settings"
        position="bottom"
        size="45%"
        radius="md"
        styles={{
          body: { overflow: 'visible' },
          content: { overflow: 'visible' }
        }}
      >
        <Stack gap="md">
          <Select
            label="Break down"
            size="md"
            comboboxProps={{ withinPortal: false, zIndex: 1000 }}
            data={[
              {
                value: 'item-carries',
                label: 'Carries by individual item'
              },
              {
                value: 'field-carries',
                label: 'Carries by custom field'
              },
              {
                value: 'field-items',
                label: 'Items by custom field'
              }
            ]}
            value={draftBreakdown}
            onChange={(value) =>
              setDraftBreakdown(
                value === 'field-carries' || value === 'field-items'
                  ? value
                  : 'item-carries'
              )
            }
          />
          {isDraftFieldBreakdown && (
            <Select
              label="Custom field"
              size="md"
              comboboxProps={{ withinPortal: false, zIndex: 1000 }}
              data={customFieldNames}
              value={draftTagField}
              placeholder="Select a custom field"
              onChange={setDraftTagField}
            />
          )}
          <Select
            label="Chart"
            size="md"
            comboboxProps={{ withinPortal: false, zIndex: 1000 }}
            data={[
              { value: 'distribution', label: 'Distribution' },
              { value: 'over-time', label: 'Over time' }
            ]}
            value={draftViewMode}
            onChange={(value) =>
              setDraftViewMode(
                value === 'over-time' ? 'over-time' : 'distribution'
              )
            }
          />
          <Button
            disabled={isDraftFieldBreakdown && draftTagField === null}
            onClick={applyStatsSettings}
          >
            Apply
          </Button>
        </Stack>
      </Drawer>
    </ResponsiveScrollArea>
  );
};
