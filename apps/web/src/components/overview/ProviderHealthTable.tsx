import { useMemo } from "react";

import { Section } from '@/components/ui/kit';
import { HStack, VStack } from '@/components/ui/kit';
import { StatusDot } from '@/components/ui/kit';
import { Table, pixel, proportional } from '@/components/ui/kit';
import type { TableColumn, TablePlugin } from '@/components/ui/kit';
import { Text } from '@/components/ui/kit';

import type { ProviderHealth } from "@/api/types";
import { PanelHeader } from "@/components/common/PanelHeader";
import { formatMs, formatNumber } from "@/utils/format";

interface HealthRow extends Record<string, unknown> {
  id: string;
  name: string;
  provider_type: string;
  circuit_state: string;
  is_active: boolean;
  consecutive_failures: number;
  total_requests: number;
  total_failures: number;
  last_error: string | null;
  latency_p50_ms: number | null;
  latency_p95_ms: number | null;
  latency_p99_ms: number | null;
  latency_samples: number;
}

const CIRCUIT_STATUS: Record<
  string,
  { variant: "success" | "warning" | "error"; label: string }
> = {
  closed: { variant: "success", label: "Closed" },
  half_open: { variant: "warning", label: "Half-open" },
  open: { variant: "error", label: "Open" },
};

function toRow(provider: ProviderHealth): HealthRow {
  return {
    id: provider.provider_id,
    name: provider.name,
    provider_type: provider.provider_type,
    circuit_state: provider.circuit_state,
    is_active: provider.is_active,
    consecutive_failures: provider.consecutive_failures,
    total_requests: provider.total_requests,
    total_failures: provider.total_failures,
    last_error: provider.last_error,
    latency_p50_ms: provider.latency_p50_ms,
    latency_p95_ms: provider.latency_p95_ms,
    latency_p99_ms: provider.latency_p99_ms,
    latency_samples: provider.latency_samples,
  };
}

function latencyColumns(maxP99: number): TableColumn<HealthRow>[] {
  return [
    {
      key: "latency_p95",
      header: "P95",
      align: "end",
      width: pixel(96),
      renderCell: (row) => (
        <Text size="sm" hasTabularNumbers>
          {row.latency_p95_ms === null ? "—" : formatMs(row.latency_p95_ms)}
        </Text>
      ),
    },
    {
      key: "latency_p99",
      header: "P99",
      width: proportional(1.1, { minWidth: 150 }),
      renderCell: (row) => {
        const p99 = row.latency_p99_ms
        if (p99 === null) {
          return (
            <Text type="supporting" size="sm" color="disabled">
              No samples
            </Text>
          )
        }
        const share = maxP99 > 0 ? Math.min(p99 / maxP99, 1) : 0
        return (
          <VStack gap={1} align="end">
            <HStack gap={2} vAlign="center">
              <Text size="sm" hasTabularNumbers weight="medium">
                {formatMs(p99)}
              </Text>
              <Text type="supporting" size="2xs">
                {formatNumber(row.latency_samples)} samples
              </Text>
            </HStack>
            <div className="h-0.5 w-full max-w-[180px] bg-primary/15">
              <div
                className="h-full bg-primary"
                style={{ width: `${share * 100}%` }}
                role="img"
                aria-label={`P99 ${formatMs(p99)} of ${formatMs(maxP99)} worst`}
              />
            </div>
          </VStack>
        )
      },
    },
  ]
}

function columns(maxP99: number): TableColumn<HealthRow>[] {
  return [
  {
    key: "name",
    header: "Provider",
    width: proportional(1, { minWidth: 160 }),
    renderCell: (row) => (
      <VStack gap={0.5}>
        <Text weight="semibold">{row.name}</Text>
        <Text type="supporting">{row.provider_type}</Text>
      </VStack>
    ),
  },
  {
    key: "circuit_state",
    header: "Circuit",
    width: pixel(150),
    renderCell: (row) => {
      const status = CIRCUIT_STATUS[row.circuit_state] ?? {
        variant: "warning" as const,
        label: row.circuit_state,
      };
      return (
        <HStack gap={2} vAlign="center">
          <StatusDot variant={status.variant} label={status.label} />
          <Text
            type="supporting"
            color={status.variant === "error" ? "accent" : undefined}
            weight={status.variant === "error" ? "semibold" : undefined}
          >
            {status.label}
          </Text>
        </HStack>
      );
    },
  },
  {
    key: "is_active",
    header: "State",
    width: pixel(110),
    renderCell: (row) =>
      row.is_active ? (
        <Text type="supporting">Active</Text>
      ) : (
        <HStack gap={2} vAlign="center">
          <StatusDot variant="neutral" label="Inactive" />
          <Text type="supporting">Inactive</Text>
        </HStack>
      ),
  },
  {
    key: "total_requests",
    header: "Requests",
    align: "end",
    width: pixel(110),
    renderCell: (row) => (
      <Text hasTabularNumbers>{formatNumber(row.total_requests)}</Text>
    ),
  },
  {
    key: "total_failures",
    header: "Failures",
    align: "end",
    width: pixel(110),
    renderCell: (row) => (
      <Text
        hasTabularNumbers
        weight={row.total_failures > 0 ? "medium" : undefined}
        color={row.total_failures > 0 ? "primary" : "secondary"}
      >
        {formatNumber(row.total_failures)}
        {row.consecutive_failures > 0 ? ` (${row.consecutive_failures})` : ""}
      </Text>
    ),
  },
  ...latencyColumns(maxP99),
  {
    key: "last_error",
    header: "Last error",
    width: proportional(1.5, { minWidth: 200 }),
    renderCell: (row) =>
      row.last_error ? (
        <Text type="supporting" maxLines={1}>
          {row.last_error}
        </Text>
      ) : (
        <Text type="supporting" color="disabled">
          —
        </Text>
      ),
  },
];

}

export function ProviderHealthTable({
  providers,
}: {
  providers: ProviderHealth[];
}) {
  const attentionRows = useMemo<TablePlugin<HealthRow>>(
    () => ({
      rowModel: "flat",
      transformBodyRow: (props, item) =>
        item.circuit_state === "open"
          ? {
              ...props,
              htmlProps: { ...props.htmlProps, "data-row-attention": "true" },
            }
          : props,
    }),
    [],
  );

  const maxP99 = useMemo(
    () => providers.reduce((highest, provider) => Math.max(highest, provider.latency_p99_ms ?? 0), 0),
    [providers],
  );

  return (
    <Section padding={0}>
      <PanelHeader
        eyebrow="Routing"
        title="Provider health"
        description="Circuit state, request volume and tail latency per upstream. Bars scale to the slowest P99 in this window."
      />
      <Table
        data={providers.map(toRow)}
        columns={columns(maxP99)}
        idKey="id"
        density="spacious"
        dividers="rows"
        hasHover
        textOverflow="truncate"
        plugins={{ attentionRows }}
      />
    </Section>
  );
}
