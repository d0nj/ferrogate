import { useState } from 'react'

import { Section } from '@/components/ui/kit'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/kit'
import { Text } from '@/components/ui/kit'
import { PanelHeader } from '@/components/common/PanelHeader'
import type { OverviewKpis } from '@/api/types'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type LatencySeries = 'end_to_end' | 'ttft'

const PERCENTILES = [50, 90, 95, 99] as const

const BAR_COLORS = ['var(--chart-4)', 'var(--chart-4)', 'var(--chart-2)', 'var(--primary)']

function ms(value: number | null | undefined): number | null {
  return value === null || value === undefined ? null : Math.round(value)
}

function formatTick(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}s`
  return `${value}ms`
}

interface LatencyChartsProps {
  kpis: OverviewKpis | null
  isLoading: boolean
}

export function LatencyCharts({ kpis, isLoading }: LatencyChartsProps) {
  const [series, setSeries] = useState<LatencySeries>('end_to_end')

  const data = PERCENTILES.map((percentile) => ({
    label: `P${percentile}`,
    value:
      series === 'end_to_end'
        ? ms(kpis?.[`latency_p${percentile}_ms` as keyof OverviewKpis] as number | null)
        : ms(kpis?.[`ttft_p${percentile}_ms` as keyof OverviewKpis] as number | null),
  }))
  const hasData = data.some((point) => point.value !== null)
  const p99 = data[3]?.value ?? null

  return (
    <Section padding={0}>
      <PanelHeader
        eyebrow="Routing"
        title="Latency distribution"
        description="Tail latency across successful and failed calls in the selected window. P99 is the number most likely to wake you up."
        actions={
          <SegmentedControl
            label="Latency series"
            size="sm"
            value={series}
            onChange={(next) => setSeries(next as LatencySeries)}
          >
            <SegmentedControlItem value="end_to_end" label="End-to-end" />
            <SegmentedControlItem value="ttft" label="TTFT" />
          </SegmentedControl>
        }
      />
      {!hasData ? (
        <div className="flex flex-col items-start gap-1 p-6">
          <Text weight="medium">
            {isLoading ? 'Loading latency samples…' : 'No latency samples in this window'}
          </Text>
          <Text type="supporting">
            Percentiles appear once requests with timing data complete.
          </Text>
        </div>
      ) : (
        <div className="p-4">
          <div className="flex items-baseline gap-2 border-b pb-3">
            <span className="font-display text-[30px] leading-none font-semibold tabular-nums">
              {p99 === null ? '—' : formatTick(p99)}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
              P99 · {series === 'end_to_end' ? 'end-to-end' : 'time to first token'}
            </span>
          </div>
          <div className="h-[230px] pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={52}
                  tickFormatter={(value: number) => formatTick(value)}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
                />
                <Tooltip
                  cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload || payload.length === 0) return null
                    const value = payload[0]?.value
                    if (typeof value !== 'number') return null
                    return (
                      <div className="border bg-popover px-3 py-2 shadow-lg">
                        <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                          {String(label)}
                        </div>
                        <div className="font-display text-lg font-semibold tabular-nums">
                          {formatTick(value)}
                        </div>
                      </div>
                    )
                  }}
                />
                <Bar dataKey="value" isAnimationActive={false} maxBarSize={56}>
                  {data.map((entry, index) => (
                    <Cell key={entry.label} fill={BAR_COLORS[index]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </Section>
  )
}
