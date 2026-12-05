import { useMemo, useState } from 'react'

import { Button } from '@/components/ui/kit'
import { EmptyState } from '@/components/ui/kit'
import { Icon } from '@/components/ui/kit'
import { Section } from '@/components/ui/kit'
import { Selector } from '@/components/ui/kit'
import { HStack, VStack } from '@/components/ui/kit'
import { Table, proportional } from '@/components/ui/kit'
import type { TableColumn } from '@/components/ui/kit'
import { Text } from '@/components/ui/kit'
import { TextInput } from '@/components/ui/kit'
import { ArrowPathIcon } from '@heroicons/react/24/outline'
import { useQuery } from '@tanstack/react-query'

import { api } from '@/api/client'
import type { PricingDto } from '@/api/types'
import { queryKeys } from '@/api/queryKeys'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { PanelHeader } from '@/components/common/PanelHeader'
import { DetailRow, RailSection, SplitPage } from '@/components/common/PageLayout'
import { StatStrip } from '@/components/common/StatStrip'
import type { StatItem } from '@/components/common/StatStrip'
import { usePageAction } from '@/components/common/use-page-action'
import { usePageDetail } from '@/components/common/use-page-detail'
import { formatNumber, formatTime, formatUsd } from '@/utils/format'

type PricingRow = PricingDto & Record<string, unknown>

function columns(): TableColumn<PricingRow>[] {
  return [
    {
      key: 'model',
      header: 'Model',
      width: proportional(1.6, { minWidth: 220 }),
      renderCell: (row) => (
        <VStack gap={0.5}>
          <Text weight="semibold">{row.model}</Text>
          <Text type="supporting" size="2xs">
            {row.provider_type}
          </Text>
        </VStack>
      ),
    },
    {
      key: 'input_cost_per_1m',
      header: 'Input · per 1M',
      align: 'end',
      width: proportional(0.8, { minWidth: 150 }),
      renderCell: (row) => (
        <Text size="sm" hasTabularNumbers>
          {formatUsd(row.input_cost_per_1m)}
        </Text>
      ),
    },
    {
      key: 'output_cost_per_1m',
      header: 'Output · per 1M',
      align: 'end',
      width: proportional(0.8, { minWidth: 150 }),
      renderCell: (row) => (
        <Text size="sm" hasTabularNumbers>
          {formatUsd(row.output_cost_per_1m)}
        </Text>
      ),
    },
    {
      key: 'updated_at',
      header: 'Updated',
      width: proportional(0.8, { minWidth: 160 }),
      renderCell: (row) => (
        <Text type="supporting" size="sm">
          {formatTime(row.updated_at)}
        </Text>
      ),
    },
  ]
}

export function PricingPage() {
  const [search, setSearch] = useState('')
  const [provider, setProvider] = useState('')
  const pricingState = useQuery({
    queryKey: queryKeys.pricing,
    queryFn: api.listPricing,
  })

  const rows = useMemo(() => pricingState.data ?? [], [pricingState.data])
  const providerOptions = useMemo(() => {
    const types = [...new Set(rows.map((row) => row.provider_type))].sort()
    return [
      { value: '', label: 'All providers' },
      ...types.map((type) => ({ value: type, label: type })),
    ]
  }, [rows])

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return rows.filter((row) => {
      if (provider && row.provider_type !== provider) return false
      if (!needle) return true
      return (
        row.model.toLowerCase().includes(needle) ||
        row.provider_type.toLowerCase().includes(needle)
      )
    })
  }, [rows, search, provider])

  const stats = useMemo<StatItem[]>(() => {
    const range = (values: number[]) =>
      values.length === 0
        ? '—'
        : `${formatUsd(Math.min(...values))}–${formatUsd(Math.max(...values))}`
    return [
      { label: 'Models priced', value: formatNumber(rows.length) },
      {
        label: 'Provider types',
        value: formatNumber(new Set(rows.map((row) => row.provider_type)).size),
      },
      {
        label: 'Input per 1M',
        value: range(rows.map((row) => row.input_cost_per_1m)),
        detail: 'Range across the catalogue',
      },
      {
        label: 'Output per 1M',
        value: range(rows.map((row) => row.output_cost_per_1m)),
        detail: 'Range across the catalogue',
      },
    ]
  }, [rows])

  usePageDetail(
    () =>
      `${filtered.length} ${filtered.length === 1 ? 'model' : 'models'} · ${providerOptions.length - 1} provider types`,
    [filtered.length, providerOptions.length],
  )

  usePageAction(
    () => (
      <Button
        label="Refresh"
        variant="secondary"
        icon={<Icon icon={ArrowPathIcon} />}
        isLoading={pricingState.isLoading}
        onClick={() => void pricingState.refetch()}
      />
    ),
    [pricingState.isLoading, pricingState.refetch],
  )

  const highestOutput = rows.reduce(
    (highest, row) => (row.output_cost_per_1m > highest.output_cost_per_1m ? row : highest),
    rows[0],
  )

  return (
    <VStack gap={4}>
      <ErrorBanner message={pricingState.error?.message ?? null} />
      <StatStrip stats={stats} />
      <SplitPage
        rail={
          <>
            <RailSection eyebrow="Basis" title="How costs are read">
              <Text type="supporting" size="xs">
                Prices are per one million tokens in USD. A request bills input tokens at the
                input rate and output tokens at the output rate; cached hits do not call the
                provider.
              </Text>
              {highestOutput ? (
                <div className="mt-3">
                  <DetailRow label="Highest output" value={highestOutput.model} />
                  <DetailRow
                    label="At"
                    value={`${formatUsd(highestOutput.output_cost_per_1m)} / 1M`}
                    mono
                  />
                  <DetailRow label="Input" value={`${formatUsd(highestOutput.input_cost_per_1m)} / 1M`} mono />
                </div>
              ) : null}
            </RailSection>
            <RailSection eyebrow="Coverage" title="Priced models">
              <DetailRow label="Rows" value={String(rows.length)} />
              <DetailRow label="Providers" value={String(providerOptions.length - 1)} />
              <DetailRow
                label="Unpriced"
                value={String(rows.filter((row) => row.input_cost_per_1m === 0).length)}
              />
            </RailSection>
          </>
        }
      >
        <Section padding={0}>
          <PanelHeader
            eyebrow="Billing"
            title="Model pricing"
            description="The unit costs used to bill key spend and rank the cost routing strategy."
            actions={
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                {filtered.length} shown
              </span>
            }
          />
          <HStack gap={3} vAlign="end" wrap="wrap" className="border-b p-3">
            <TextInput
              label="Search"
              value={search}
              onChange={setSearch}
              placeholder="Search models"
              width={288}
            />
            <Selector
              label="Provider"
              options={providerOptions}
              value={provider}
              onChange={setProvider}
              width={224}
            />
          </HStack>
          <Table
            data={filtered as PricingRow[]}
            columns={columns()}
            idKey="model"
            density="spacious"
            dividers="rows"
            hasHover
            textOverflow="truncate"
            emptyState={
              <EmptyState
                title="No pricing rows"
                description="No model matches the current filters."
                isCompact
              />
            }
          />
        </Section>
      </SplitPage>
    </VStack>
  )
}
