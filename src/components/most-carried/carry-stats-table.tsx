import { Badge, Table } from '@mantine/core';

type CarryStatsTableData = {
  id: string;
  name: string;
  itemCount: number;
  carryCount: number;
  color: string;
};

type CarryStatsTableProps = {
  data: CarryStatsTableData[];
  metric: 'carries' | 'items';
};

const safeToPercent = (value: number, total: number) => {
  if (total === 0) {
    return 0;
  }

  return (value / total) * 100;
};

export const CarryStatsTable = ({ data, metric }: CarryStatsTableProps) => {
  const totalItemCount = data.reduce((acc, item) => acc + item.itemCount, 0);
  const totalCarryCount = data.reduce((acc, item) => acc + item.carryCount, 0);
  const total = metric === 'carries' ? totalCarryCount : totalItemCount;
  const totalPercentage = data.reduce(
    (acc, item) =>
      acc +
      safeToPercent(
        metric === 'carries' ? item.carryCount : item.itemCount,
        total
      ),
    0
  );
  const columnLabel = metric === 'carries' ? 'Carries' : 'Items';
  const rows = data
    .toSorted((a, b) =>
      metric === 'carries'
        ? b.carryCount - a.carryCount
        : b.itemCount - a.itemCount
    )
    .map((item) => {
      const value = metric === 'carries' ? item.carryCount : item.itemCount;
      const percentage = safeToPercent(value, total);

      return (
        <Table.Tr key={item.id}>
          <Table.Td>{item.name}</Table.Td>
          <Table.Td>{value.toLocaleString('en-US')}</Table.Td>
          <Table.Td>{percentage.toFixed(0)}%</Table.Td>
          <Table.Td>
            <Badge size="xs" circle color={item.color} />
          </Table.Td>
        </Table.Tr>
      );
    });

  return (
    <Table>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Name</Table.Th>
          <Table.Th>{columnLabel}</Table.Th>
          <Table.Th>%</Table.Th>
          <Table.Th>Color</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows}
        <Table.Tr>
          <Table.Td>Summary</Table.Td>
          <Table.Td>{total}</Table.Td>
          <Table.Td>{totalPercentage.toFixed(0)}%</Table.Td>
          <Table.Td />
        </Table.Tr>
      </Table.Tbody>
    </Table>
  );
};
