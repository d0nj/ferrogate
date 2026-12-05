import { ProgressBar } from '@/components/ui/kit'
import { Text } from '@/components/ui/kit'
import { VStack } from '@/components/ui/kit'

import type { VirtualKeyDto } from '@/api/types'
import { DetailRow } from '@/components/common/PageLayout'
import { formatNumber, formatUsd } from '@/utils/format'

export function KeyBudgetSummary({ keys }: { keys: VirtualKeyDto[] }) {
  const budgeted = keys.filter((key) => key.budget_usd !== null && key.budget_usd > 0)
  const totalBudget = budgeted.reduce((total, key) => total + (key.budget_usd ?? 0), 0)
  const totalSpend = keys.reduce((total, key) => total + key.spent_usd, 0)
  const nearLimit = budgeted.filter(
    (key) => key.spent_usd >= (key.budget_usd ?? 0) * 0.8,
  ).length
  const ratio = totalBudget > 0 ? totalSpend / totalBudget : 0

  return (
    <VStack gap={3}>
      <div>
        <Text type="label">Committed spend</Text>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-display text-[26px] leading-none font-semibold tabular-nums">
            {formatUsd(totalSpend)}
          </span>
          {totalBudget > 0 ? (
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
              of {formatUsd(totalBudget)}
            </span>
          ) : null}
        </div>
      </div>
      {totalBudget > 0 ? (
        <ProgressBar
          label="Spend against configured key budgets"
          isLabelHidden
          value={Math.min(ratio, 1) * 100}
          variant={ratio >= 1 ? 'error' : ratio >= 0.8 ? 'warning' : 'accent'}
        />
      ) : null}
      <div>
        <DetailRow label="Keys budgeted" value={`${formatNumber(budgeted.length)} / ${formatNumber(keys.length)}`} />
        <DetailRow label="Near limit" value={formatNumber(nearLimit)} />
        <DetailRow label="Unbudgeted" value={formatNumber(keys.length - budgeted.length)} />
      </div>
      <Text type="supporting" size="xs">
        Budgets are lifetime caps per key. Reset spend from a key&apos;s editor to begin a new period.
      </Text>
    </VStack>
  )
}
