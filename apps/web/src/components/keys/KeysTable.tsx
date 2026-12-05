import { Badge } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/kit';
import { HStack } from '@/components/ui/kit';
import { Icon } from '@/components/ui/kit';
import { IconButton } from '@/components/ui/kit';
import { ProgressBar } from '@/components/ui/kit';
import { Switch } from '@/components/ui/kit';
import { pixel, proportional, Table } from '@/components/ui/kit';
import type { TableColumn } from '@/components/ui/kit';
import { Text } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';
import { PencilSquareIcon, TrashIcon } from '@heroicons/react/24/outline';

import type { VirtualKeyDto } from '@/api/types';
import { formatNumber, formatUsd } from '@/utils/format';

type KeyRow = VirtualKeyDto & Record<string, unknown>;

interface KeysTableProps {
  keys: VirtualKeyDto[];
  onToggleActive: (key: VirtualKeyDto, isActive: boolean) => void;
  onEdit: (key: VirtualKeyDto) => void;
  onRevoke: (key: VirtualKeyDto) => void;
}

const columns: TableColumn<KeyRow>[] = [
  {
    key: 'name',
    header: 'Key',
    width: proportional(1.4, { minWidth: 190 }),
    renderCell: (item) => (
      <VStack gap={0.5}>
        <Text weight="semibold">{item.name}</Text>
        <Text type="supporting" size="2xs" maxLines={1}>
          {item.key_prefix} ·{' '}
          {item.allowed_models.length === 0
            ? 'all models'
            : `${item.allowed_models.length} ${item.allowed_models.length === 1 ? 'model' : 'models'}`}
        </Text>
      </VStack>
    ),
  },
  {
    key: 'budget_usd',
    header: 'Spend · Budget',
    width: proportional(1.2, { minWidth: 180 }),
    renderCell: (item) => <SpendCell item={item} />,
  },
  {
    key: 'rpm_limit',
    header: 'Limits',
    width: proportional(0.8, { minWidth: 110 }),
    renderCell: (item) => <LimitsCell item={item} />,
  },
];

function SpendCell({ item }: { item: VirtualKeyDto }) {
  const budget = item.budget_usd;

  if (!budget) {
    return (
      <HStack gap={2} vAlign="center">
        <Text size="sm" hasTabularNumbers>
          {formatUsd(item.spent_usd)}
        </Text>
        <Badge variant="neutral" label="Unmetered" />
      </HStack>
    );
  }

  const ratio = item.spent_usd / budget;
  return (
    <VStack gap={1}>
      <Text size="sm" hasTabularNumbers>
        {formatUsd(item.spent_usd)} of {formatUsd(budget)}
      </Text>
      <ProgressBar
        label={`${item.name} spend against budget`}
        isLabelHidden
        value={Math.min(ratio, 1) * 100}
        variant={ratio >= 1 ? 'error' : ratio >= 0.8 ? 'warning' : 'accent'}
      />
    </VStack>
  );
}

function LimitsCell({ item }: { item: VirtualKeyDto }) {
  return (
    <VStack gap={0.5}>
      <Text size="sm" hasTabularNumbers>
        {item.rpm_limit ? `${formatNumber(item.rpm_limit)} RPM` : 'RPM ∞'}
      </Text>
      <Text size="sm" color="secondary" hasTabularNumbers>
        {item.tpm_limit ? `${formatNumber(item.tpm_limit)} TPM` : 'TPM ∞'}
      </Text>
    </VStack>
  );
}

function KeyActions({
  item,
  onEdit,
  onRevoke,
}: {
  item: VirtualKeyDto;
  onEdit: (key: VirtualKeyDto) => void;
  onRevoke: (key: VirtualKeyDto) => void;
}) {
  return (
    <HStack gap={1} vAlign="center" justify="end">
      <IconButton
        label="Edit key"
        tooltip="Edit key"
        variant="ghost"
        size="sm"
        icon={<Icon icon={PencilSquareIcon} />}
        onClick={() => onEdit(item)}
      />
      <IconButton
        label="Revoke key"
        tooltip="Revoke key"
        variant="ghost"
        size="sm"
        icon={<Icon icon={TrashIcon} />}
        onClick={() => onRevoke(item)}
      />
    </HStack>
  );
}

export function KeysTable({ keys, onToggleActive, onEdit, onRevoke }: KeysTableProps) {
  return (
    <Table
      data={keys as KeyRow[]}
      idKey="id"
      density="spacious"
      dividers="rows"
      hasHover
      textOverflow="truncate"
      columns={[
        ...columns,
        {
          key: 'active',
          header: 'Active',
          width: pixel(80),
          renderCell: (item) => (
            <Switch
              label={`${item.name} active`}
              isLabelHidden
              size="sm"
              value={item.is_active}
              onChange={(isActive) => onToggleActive(item, isActive)}
            />
          ),
        },
        {
          key: 'actions',
          header: '',
          width: pixel(96),
          align: 'end',
          renderCell: (item) => <KeyActions item={item} onEdit={onEdit} onRevoke={onRevoke} />,
        },
      ]}
      emptyState={
        <EmptyState
          title="No virtual keys yet"
          description="Create a virtual key to start issuing credentials."
          isCompact
        />
      }
    />
  );
}
