import { useState } from 'react'

import { Badge } from '@/components/ui/kit'
import { Button } from '@/components/ui/kit'
import { EmptyState } from '@/components/ui/kit'
import { Icon } from '@/components/ui/kit'
import { Section } from '@/components/ui/kit'
import { Selector } from '@/components/ui/kit'
import { VStack } from '@/components/ui/kit'
import { Table, pixel, proportional } from '@/components/ui/kit'
import type { TableColumn } from '@/components/ui/kit'
import { Text } from '@/components/ui/kit'
import { TextInput } from '@/components/ui/kit'
import { ArrowPathIcon } from '@heroicons/react/24/outline'
import { useQuery } from '@tanstack/react-query'

import { api } from '@/api/client'
import type { AuditEntryDto } from '@/api/types'
import { queryKeys } from '@/api/queryKeys'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { PanelHeader } from '@/components/common/PanelHeader'
import { RailSection, SplitPage } from '@/components/common/PageLayout'
import { StatStrip } from '@/components/common/StatStrip'
import { usePageAction } from '@/components/common/use-page-action'
import { usePageDetail } from '@/components/common/use-page-detail'
import { formatTime } from '@/utils/format'

type AuditRow = AuditEntryDto & Record<string, unknown>

const OUTCOME_OPTIONS = [
  { value: '', label: 'All outcomes' },
  { value: 'allow', label: 'Allowed' },
  { value: 'deny', label: 'Denied' },
]

const COLUMNS: TableColumn<AuditRow>[] = [
  {
    key: 'created_at',
    header: 'When',
    width: proportional(0.8, { minWidth: 150 }),
    renderCell: (row) => (
      <Text size="sm" hasTabularNumbers>
        {formatTime(row.created_at)}
      </Text>
    ),
  },
  {
    key: 'actor_label',
    header: 'Actor',
    width: proportional(0.8, { minWidth: 110 }),
    renderCell: (row) => <Text size="sm">{row.actor_label}</Text>,
  },
  {
    key: 'action',
    header: 'Action',
    width: proportional(1.1, { minWidth: 140 }),
    renderCell: (row) => <Text size="sm">{row.action}</Text>,
  },
  {
    key: 'target',
    header: 'Target · detail',
    width: proportional(1.3, { minWidth: 160 }),
    renderCell: (row) => (
      <VStack gap={0.5}>
        <Text size="sm">{row.target ?? '—'}</Text>
        {row.detail ? (
          <Text size="2xs" type="supporting" maxLines={1}>
            {row.detail}
          </Text>
        ) : null}
      </VStack>
    ),
  },
  {
    key: 'outcome',
    header: 'Outcome',
    width: pixel(90),
    renderCell: (row) => (
      <Badge
        variant={row.outcome === 'deny' ? 'error' : 'success'}
        label={row.outcome}
      />
    ),
  },
]

export function AuditLogPage() {
  const [actor, setActor] = useState('')
  const [action, setAction] = useState('')
  const [outcome, setOutcome] = useState('')
  const auditState = useQuery({
    queryKey: queryKeys.audit(JSON.stringify({ actor, action, outcome })),
    queryFn: () => api.listAudit({ actor, action, outcome }),
  })

  const entries = auditState.data?.entries ?? []
  const total = auditState.data?.total ?? 0

  usePageDetail(
    () =>
      total > 0
        ? `${total} ${total === 1 ? 'entry' : 'entries'} · newest first`
        : 'Newest first',
    [total],
  )

  usePageAction(
    () => (
      <Button
        label="Refresh"
        variant="secondary"
        icon={<Icon icon={ArrowPathIcon} />}
        isLoading={auditState.isLoading}
        onClick={() => void auditState.refetch()}
      />
    ),
    [auditState.isLoading, auditState.refetch],
  )

  const denied = entries.filter((entry) => entry.outcome === 'deny').length
  const actors = new Set(entries.map((entry) => entry.actor_label)).size
  const hasFilters = actor.trim() !== '' || action.trim() !== '' || outcome !== ''

  return (
    <VStack gap={4}>
      <ErrorBanner message={auditState.error?.message ?? null} />
      <StatStrip
        stats={[
          { label: 'Entries', value: String(total), detail: 'Matching the query' },
          { label: 'Allowed', value: String(entries.length - denied), detail: 'On this page' },
          { label: 'Denied', value: String(denied), detail: 'On this page' },
          { label: 'Actors', value: String(actors), detail: 'On this page' },
        ]}
      />
      <SplitPage
        side="start"
        rail={
          <>
            <RailSection eyebrow="Query" title="Filters">
              <VStack gap={4}>
                <TextInput
                  label="Actor"
                  value={actor}
                  onChange={setActor}
                  placeholder="Email or user ID"
                />
                <TextInput
                  label="Action"
                  value={action}
                  onChange={setAction}
                  placeholder="exact action"
                />
                <Selector
                  label="Outcome"
                  options={OUTCOME_OPTIONS}
                  value={outcome}
                  onChange={setOutcome}
                />
                {hasFilters ? (
                  <Button
                    label="Clear filters"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setActor('')
                      setAction('')
                      setOutcome('')
                    }}
                  />
                ) : null}
              </VStack>
            </RailSection>
            <RailSection eyebrow="Retention" title="Immutable trail">
              <Text type="supporting" size="xs">
                Entries are append-only and cannot be edited from the console. Denied requests
                appear alongside successful admin mutations.
              </Text>
            </RailSection>
          </>
        }
      >
        <Section padding={0}>
          <PanelHeader
            eyebrow="Organization"
            title="Audit trail"
            description="Admin mutations and denied requests, newest first."
            actions={
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                {hasFilters ? 'Filtered' : 'All entries'}
              </span>
            }
          />
          <Table
            data={entries as AuditRow[]}
            columns={COLUMNS}
            idKey="id"
            density="spacious"
            dividers="rows"
            hasHover
            textOverflow="truncate"
            emptyState={
              <EmptyState
                title="No audit entries"
                description="Clear the filters to see every recorded admin action."
                isCompact
              />
            }
          />
        </Section>
      </SplitPage>
    </VStack>
  )
}
