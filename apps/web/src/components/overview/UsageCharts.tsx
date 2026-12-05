import { useMemo, useState } from 'react'

import { Card } from '@/components/ui/kit'
import { Section } from '@/components/ui/kit'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/kit'
import { HStack, VStack } from '@/components/ui/kit'
import { Heading, Text } from '@/components/ui/kit'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { TimeseriesBucket } from '@/api/types'
import { formatNumber, formatUsd } from '@/utils/format'

type Metric = 'tokens' | 'spend'

const SERIES_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-7)',
  'var(--chart-8)',
]

const MAX_SERIES = SERIES_COLORS.length

interface ChartPoint {
  label: string
  [series: string]: string | number
}

interface ChartModel {
  points: ChartPoint[]
  series: string[]
}

function seriesKey(model: string, provider: string): string {
  return `${model} · ${provider}`
}

function buildModel(buckets: TimeseriesBucket[], metric: Metric): ChartModel {
  const totals = new Map<string, number>()
  for (const bucket of buckets) {
    for (const entry of bucket.by_model) {
      const key = seriesKey(entry.model, entry.provider)
      const amount = metric === 'tokens' ? entry.tokens : entry.spend_usd
      totals.set(key, (totals.get(key) ?? 0) + amount)
    }
  }

  const series = [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_SERIES)
    .map(([key]) => key)

  const points = buckets.map((bucket) => {
    const point: ChartPoint = { label: bucket.label }
    for (const key of series) {
      point[key] = 0
    }
    for (const entry of bucket.by_model) {
      const key = seriesKey(entry.model, entry.provider)
      if (series.includes(key)) {
        const amount = metric === 'tokens' ? entry.tokens : entry.spend_usd
        point[key] = (point[key] as number) + amount
      }
    }
    return point
  })

  return { points, series }
}

function formatAxis(value: number, metric: Metric): string {
  if (metric === 'spend') return `$${value.toFixed(value < 1 ? 2 : 0)}`
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`
  return String(value)
}

interface ChartTooltipProps {
  active?: boolean
  label?: string | number
  payload?: Array<{ dataKey?: string | number; value?: number; color?: string }>
  metric: Metric
}

function ChartTooltip({ active, label, payload = [], metric }: ChartTooltipProps) {
  if (!active || payload.length === 0) return null
  const rows = [...payload].sort((a, b) => (b.value ?? 0) - (a.value ?? 0))

  return (
    <Card padding={3} elevation="med">
      <VStack gap={1.5}>
        <Text weight="semibold">{String(label ?? '')}</Text>
        {rows.map((row) => (
          <HStack key={String(row.dataKey)} gap={2} vAlign="center" hAlign="between">
            <HStack gap={1.5} vAlign="center">
              <span
                aria-hidden="true"
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: row.color,
                }}
              />
              <Text type="supporting" maxLines={1}>
                {String(row.dataKey)}
              </Text>
            </HStack>
            <Text type="supporting" hasTabularNumbers>
              {metric === 'spend' ? formatUsd(row.value ?? 0) : formatNumber(row.value ?? 0)}
            </Text>
          </HStack>
        ))}
      </VStack>
    </Card>
  )
}

interface UsageChartsProps {
  buckets: TimeseriesBucket[]
  isLoading: boolean
}

export function UsageCharts({ buckets, isLoading }: UsageChartsProps) {
  const [metric, setMetric] = useState<Metric>('tokens')
  const { points, series } = useMemo(() => buildModel(buckets, metric), [buckets, metric])

  return (
    <Section padding={0}>
      <VStack gap={0}>
        <HStack hAlign="between" vAlign="end" gap={3} wrap="wrap" className="border-b p-4">
          <VStack gap={1}>
            <Text type="label">Usage by model</Text>
            <Heading level={2}>Tokens &amp; spend</Heading>
          </VStack>
          <SegmentedControl
            label="Usage metric"
            size="sm"
            value={metric}
            onChange={(next) => setMetric(next as Metric)}
          >
            <SegmentedControlItem value="tokens" label="Tokens" />
            <SegmentedControlItem value="spend" label="Spend ($)" />
          </SegmentedControl>
        </HStack>

        {series.length === 0 ? (
          <div className="flex flex-col items-start gap-1 p-6">
            <Text weight="medium">{isLoading ? 'Loading series…' : 'No traffic in this window'}</Text>
            <Text type="supporting">
              Routed requests appear here within a few seconds of completion.
            </Text>
          </div>
        ) : (
          <VStack gap={3} padding={4}>
            <HStack gap={3} wrap="wrap">
              {series.map((key, index) => (
                <HStack key={key} gap={1.5} vAlign="center">
                  <span
                    aria-hidden="true"
                    className="size-2"
                    style={{ backgroundColor: SERIES_COLORS[index % SERIES_COLORS.length] }}
                  />
                  <Text size="xs" color="secondary" maxLines={1}>
                    {key}
                  </Text>
                </HStack>
              ))}
            </HStack>
            <VStack width="100%" height={260}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={52}
                    tickFormatter={(value: number) => formatAxis(value, metric)}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
                  />
                  <Tooltip
                    cursor={{ stroke: 'var(--border)' }}
                    content={<ChartTooltip metric={metric} />}
                  />
                  {series.map((key, index) => (
                    <Area
                      key={key}
                      type="monotone"
                      dataKey={key}
                      stackId="usage"
                      stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
                      fill={SERIES_COLORS[index % SERIES_COLORS.length]}
                      fillOpacity={0.18}
                      strokeWidth={1.5}
                      isAnimationActive={false}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </VStack>
          </VStack>
        )}
      </VStack>
    </Section>
  )
}
