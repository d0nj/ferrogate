import type { OverviewKpis, TimeseriesBucket } from '@/api/types'
import { StatStrip } from '@/components/common/StatStrip'
import type { StatItem } from '@/components/common/StatStrip'
import { formatMs, formatNumber, formatUsd } from '@/utils/format'

function buildMetrics(
  kpis: OverviewKpis | null,
  buckets: TimeseriesBucket[],
): StatItem[] {
  if (!kpis) {
    return [
      { label: 'Requests', value: '—', detail: 'RPM —' },
      { label: 'Estimated cost', value: '—', detail: 'No traffic' },
      { label: 'Input tokens', value: '—' },
      { label: 'Output tokens', value: '—' },
      { label: 'TTFT', value: '—', detail: 'p50 — · p95 —' },
      { label: 'Errors', value: '—', detail: 'Fallback —' },
    ]
  }

  const inputTokens = buckets.reduce((total, bucket) => total + bucket.input_tokens, 0)
  const outputTokens = buckets.reduce((total, bucket) => total + bucket.output_tokens, 0)

  return [
    {
      label: 'Requests',
      value: formatNumber(kpis.total_requests),
      detail: `${kpis.rpm.toFixed(1)} RPM`,
    },
    {
      label: 'Estimated cost',
      value: formatUsd(kpis.total_spend_usd),
      detail: `Cache hits ${kpis.cache_hit_rate_pct.toFixed(1)}%`,
    },
    {
      label: 'Input tokens',
      value: formatNumber(inputTokens),
      detail: 'Prompt tokens in this window',
    },
    {
      label: 'Output tokens',
      value: formatNumber(outputTokens),
      detail: 'Completion tokens in this window',
    },
    {
      label: 'TTFT',
      value: formatMs(kpis.ttft_p50_ms),
      detail: `p95 ${formatMs(kpis.ttft_p95_ms)} · p99 ${formatMs(kpis.ttft_p99_ms)}`,
    },
    {
      label: 'Errors',
      value: `${kpis.error_rate_pct.toFixed(2)}%`,
      detail: `Fallback ${kpis.fallback_rate_pct.toFixed(2)}%`,
    },
  ]
}

interface OverviewSummaryProps {
  kpis: OverviewKpis | null
  buckets: TimeseriesBucket[]
}

export function OverviewSummary({ kpis, buckets }: OverviewSummaryProps) {
  return <StatStrip stats={buildMetrics(kpis, buckets)} />
}
