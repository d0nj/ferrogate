import { Grid } from '@/components/ui/kit'
import { Section } from '@/components/ui/kit'
import { VStack } from '@/components/ui/kit'

import { cn } from '@/lib/utils'

export interface StatItem {
  label: string
  value: string
  detail?: string
}

export function StatStrip({ stats }: { stats: StatItem[] }) {
  return (
    <Section padding={0}>
      <Grid columns={{ minWidth: 150, max: 6 }} gap={0}>
        {stats.map((stat) => (
          <VStack
            key={stat.label}
            gap={2}
            className="border-b border-r p-4 last:border-r-0 xl:border-b-0"
          >
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {stat.label}
            </span>
            <span
              className={cn(
                'font-display leading-none font-semibold tabular-nums',
                stat.value.length > 9 ? 'text-[20px]' : 'text-[28px]',
              )}
            >
              {stat.value}
            </span>
            {stat.detail ? (
              <span className="truncate text-[11px] text-muted-foreground">{stat.detail}</span>
            ) : null}
          </VStack>
        ))}
      </Grid>
    </Section>
  )
}
