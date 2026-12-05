import { useMemo } from 'react';

import { HStack } from '@/components/ui/kit';
import { NumberInput } from '@/components/ui/kit';
import { Selector } from '@/components/ui/kit';
import { Switch } from '@/components/ui/kit';
import { TextInput } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: '200', label: '200 OK' },
  { value: '400', label: '400 Bad request' },
  { value: '401', label: '401 Unauthorized' },
  { value: '403', label: '403 Forbidden' },
  { value: '429', label: '429 Rate limited' },
  { value: '502', label: '502 Bad gateway' },
  { value: '503', label: '503 Unavailable' },
];

export interface LogFilters {
  search: string;
  status: string;
  model: string;
  pageSize: number;
}

interface LogFiltersBarProps {
  filters: LogFilters;
  onChange: (filters: LogFilters) => void;
  isRedacted: boolean;
  onRedactedChange: (isRedacted: boolean) => void;
  orientation?: 'horizontal' | 'vertical';
}

export function LogFiltersBar({
  filters,
  onChange,
  isRedacted,
  onRedactedChange,
  orientation = 'horizontal',
}: LogFiltersBarProps) {
  const statusOptions = useMemo(() => STATUS_OPTIONS, []);

  if (orientation === 'vertical') {
    return (
      <VStack gap={4}>
        <TextInput
          label="Search"
          value={filters.search}
          onChange={(search) => onChange({ ...filters, search })}
          placeholder="Request ID, key or model"
        />
        <Selector
          label="Status"
          options={statusOptions}
          value={filters.status}
          onChange={(status) => onChange({ ...filters, status })}
        />
        <TextInput
          label="Model"
          value={filters.model}
          onChange={(model) => onChange({ ...filters, model })}
          placeholder="exact model"
        />
        <NumberInput
          label="Page size"
          value={filters.pageSize}
          min={10}
          max={200}
          step={10}
          isIntegerOnly
          onChange={(pageSize) => onChange({ ...filters, pageSize: pageSize ?? 50 })}
        />
        <div className="border-t pt-3">
          <Switch label="Redact prompts" value={isRedacted} onChange={onRedactedChange} />
        </div>
      </VStack>
    );
  }

  return (
    <VStack gap={3}>
      <HStack gap={3} vAlign="end" wrap="wrap">
        <TextInput
          label="Search"
          value={filters.search}
          onChange={(search) => onChange({ ...filters, search })}
          placeholder="Search requests or paste an ID…"
          width={288}
        />
        <Selector
          label="Status"
          options={statusOptions}
          value={filters.status}
          onChange={(status) => onChange({ ...filters, status })}
          width={224}
        />
        <TextInput
          label="Model"
          value={filters.model}
          onChange={(model) => onChange({ ...filters, model })}
          placeholder="exact model"
          width={224}
        />
        <NumberInput
          label="Page size"
          value={filters.pageSize}
          min={10}
          max={200}
          step={10}
          isIntegerOnly
          onChange={(pageSize) => onChange({ ...filters, pageSize: pageSize ?? 50 })}
          width={128}
        />
      </HStack>
      <Switch label="Redact Prompts" value={isRedacted} onChange={onRedactedChange} />
    </VStack>
  );
}
