import { useState } from "react";

import { Button } from '@/components/ui/kit';
import { Icon } from '@/components/ui/kit';
import { Section } from '@/components/ui/kit';
import { HStack } from '@/components/ui/kit';
import { Pagination } from '@/components/ui/kit';
import { Text } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';
import { getCoreRowModel, useLegacyTable } from "@tanstack/react-table/legacy";
import { ArrowPathIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";

import { api } from "@/api/client";
import type { RequestLogDto } from "@/api/types";
import { EmptyState } from '@/components/ui/kit';
import { ErrorBanner } from "@/components/common/ErrorBanner";
import { PanelHeader } from "@/components/common/PanelHeader";
import { DetailRow, RailSection, SplitPage } from "@/components/common/PageLayout";
import { StatStrip } from "@/components/common/StatStrip";
import { usePageAction } from "@/components/common/use-page-action";
import { usePageDetail } from "@/components/common/use-page-detail";
import { LogFiltersBar } from "@/components/logs/LogFiltersBar";
import type { LogFilters } from "@/components/logs/LogFiltersBar";
import { LogInspectorDrawer } from "@/components/logs/LogInspectorDrawer";
import { LogsTable } from "@/components/logs/LogsTable";
import { logColumns } from "@/components/logs/logColumns";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";

export function LogsPage() {
  const [filters, setFilters] = useState<LogFilters>({
    search: "",
    status: "",
    model: "",
    pageSize: 50,
  });
  const [page, setPage] = useState(1);
  const [redactOverride, setRedactOverride] = useState<boolean | null>(null);
  const [selectedLog, setSelectedLog] = useState<RequestLogDto | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const logsQuery = {
    page,
    page_size: filters.pageSize,
    status: filters.status || undefined,
    model: filters.model.trim() || undefined,
    search: filters.search.trim() || undefined,
  };

  const logsState = useQuery({
    queryKey: queryKeys.logs(JSON.stringify(logsQuery)),
    queryFn: () => api.listLogs(logsQuery),
  });

  const settingsState = useQuery({
    queryKey: queryKeys.settings,
    queryFn: api.getSettings,
  });
  const isRedacted =
    redactOverride ?? settingsState.data?.redact_prompts ?? false;
  const items = logsState.data?.items ?? [];
  const total = logsState.data?.total ?? 0;
  const hasFilters =
    filters.search.trim() !== "" || filters.status !== "" || filters.model.trim() !== "";

  const table = useLegacyTable({
    data: items,
    columns: logColumns,
    getCoreRowModel: getCoreRowModel(),
  });

  function applyFilters(next: LogFilters) {
    setFilters(next);
    setPage(1);
  }

  async function toggleRedaction(next: boolean) {
    setRedactOverride(next);
    setSettingsError(null);
    try {
      await api.putSettings({ redact_prompts: next });
    } catch (cause) {
      setSettingsError(cause instanceof Error ? cause.message : String(cause));
      setRedactOverride(!next);
    }
  }

  usePageDetail(
    () =>
      total > 0
        ? `${total} ${total === 1 ? "request" : "requests"} · newest first`
        : "Newest first",
    [total],
  );

  usePageAction(
    () => (
      <Button
        label="Refresh"
        variant="secondary"
        icon={<Icon icon={ArrowPathIcon} />}
        onClick={() => void logsState.refetch()}
      />
    ),
    [logsState.refetch],
  )

  const pageErrors = items.filter((item) => item.status_code >= 400).length
  const cacheHits = items.filter((item) => item.cache_hit).length
  const averageLatency =
    items.length > 0
      ? Math.round(items.reduce((sum, item) => sum + item.latency_ms, 0) / items.length)
      : 0

  return (
    <VStack gap={4}>
      <ErrorBanner message={logsState.error?.message ?? settingsError} />
      <StatStrip
        stats={[
          { label: 'Requests', value: String(total), detail: 'Matching the current query' },
          {
            label: 'Errors',
            value: String(pageErrors),
            detail: items.length > 0 ? `Across ${items.length} on this page` : 'Page is empty',
          },
          {
            label: 'Avg latency',
            value: items.length > 0 ? `${averageLatency} ms` : '—',
            detail: 'For rows on this page',
          },
          {
            label: 'Cache hits',
            value: String(cacheHits),
            detail: items.length > 0 ? `Of ${items.length} visible` : 'Page is empty',
          },
        ]}
      />
      <SplitPage
        side="start"
        rail={
          <>
            <RailSection eyebrow="Query" title="Filters">
              <LogFiltersBar
                filters={filters}
                onChange={applyFilters}
                isRedacted={isRedacted}
                onRedactedChange={toggleRedaction}
                orientation="vertical"
              />
            </RailSection>
            <RailSection eyebrow="Scope" title="What is stored">
              <DetailRow label="Search covers" value="ID / key / model" />
              <DetailRow label="Prompt text" value={isRedacted ? 'Redacted' : 'Stored'} />
              <DetailRow label="Page size" value={String(filters.pageSize)} />
              <Text type="supporting" size="xs" className="mt-2 block">
                Prompt and response text are never searched, only the metadata shown in the table.
              </Text>
            </RailSection>
          </>
        }
      >
        <Section padding={0}>
          <PanelHeader
            eyebrow="Telemetry"
            title="Request log"
            description="Every proxied request, newest first. Open a row to inspect routing and payloads."
            actions={
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                {hasFilters ? 'Filtered' : 'All traffic'}
              </span>
            }
          />
          {items.length === 0 && !logsState.isLoading ? (
            <EmptyState
              title="No requests match"
              description="Clear the search or filters to see every proxied request."
              headingLevel={3}
              icon={<Icon icon={MagnifyingGlassIcon} size="md" />}
              actions={
                hasFilters ? (
                  <Button
                    label="Clear filters"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      applyFilters({
                        search: "",
                        status: "",
                        model: "",
                        pageSize: filters.pageSize,
                      })
                    }
                  />
                ) : undefined
              }
            />
          ) : (
            <LogsTable table={table} onSelect={setSelectedLog} />
          )}
          {items.length > 0 ? (
            <HStack
              hAlign="between"
              vAlign="center"
              wrap="wrap"
              gap={3}
              className="border-t p-3"
            >
              <Text size="sm" color="secondary" hasTabularNumbers>
                {`${(page - 1) * filters.pageSize + 1}–${(page - 1) * filters.pageSize + items.length} of ${total}`}
              </Text>
              <Pagination
                page={page}
                onChange={setPage}
                totalItems={total}
                pageSize={filters.pageSize}
                variant="compact"
                label="Log pages"
              />
            </HStack>
          ) : null}
        </Section>
      </SplitPage>

      <LogInspectorDrawer
        log={selectedLog}
        isRedacted={isRedacted}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelectedLog(null);
        }}
      />
    </VStack>
  );
}
