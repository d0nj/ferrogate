import { useState } from "react";

import { Badge } from '@/components/ui/kit';
import { Button } from '@/components/ui/kit';
import { Section } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/kit';
import { HStack } from '@/components/ui/kit';
import { pixel, proportional, Table } from '@/components/ui/kit';
import type { TableColumn } from '@/components/ui/kit';
import { Icon } from '@/components/ui/kit';
import { IconButton } from '@/components/ui/kit';
import { Text } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';
import { ArrowPathIcon, PencilSquareIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/outline";

import { api } from "@/api/client";
import type { McpServerDto } from "@/api/types";
import { ErrorBanner } from "@/components/common/ErrorBanner";
import { PanelHeader } from "@/components/common/PanelHeader";
import { RailSection, SplitPage } from "@/components/common/PageLayout";
import { StatStrip } from "@/components/common/StatStrip";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { useToast } from '@/components/ui/kit';
import { usePageAction } from "@/components/common/use-page-action";
import { usePageDetail } from "@/components/common/use-page-detail";
import { McpServerDialog } from "@/components/mcp/McpServerDialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";

type McpServerRow = McpServerDto & Record<string, unknown>;

function statusVariant(server: McpServerDto): "success" | "error" | "neutral" {
  if (!server.is_active) return "neutral";
  if (server.last_status === "ready") return "success";
  if (server.last_status === "unreachable") return "error";
  return "neutral";
}

function statusLabel(server: McpServerDto): string {
  if (!server.is_active) return "Paused";
  return server.last_status ?? "never_synced";
}

const serverColumns: TableColumn<McpServerRow>[] = [
  {
    key: "name",
    header: "Server",
    width: proportional(1, { minWidth: 140 }),
    renderCell: (server) => (
      <VStack gap={0.5}>
        <Text weight="semibold">{server.name}</Text>
        <Text type="supporting" size="2xs">
          {server.url}
        </Text>
      </VStack>
    ),
  },
  {
    key: "transport",
    header: "Transport",
    width: pixel(100),
    renderCell: (server) => (
      <Badge variant="neutral" label={server.transport} />
    ),
  },
  {
    key: "last_status",
    header: "Status",
    width: pixel(130),
    renderCell: (server) => (
      <Badge variant={statusVariant(server)} label={statusLabel(server)} />
    ),
  },
  {
    key: "tool_count",
    header: "Tools",
    align: "end",
    width: pixel(80),
    renderCell: (server) => (
      <Text size="sm" hasTabularNumbers>
        {server.tool_count}
      </Text>
    ),
  },
];

export function McpPage() {
  const showToast = useToast();
  const { ask, dialog: confirmDialog } = useConfirmDialog();
  const queryClient = useQueryClient();
  const serversState = useQuery({
    queryKey: queryKeys.mcpServers,
    queryFn: api.listMcpServers,
  });
  const toolsState = useQuery({
    queryKey: queryKeys.mcpTools,
    queryFn: api.listMcpTools,
  });
  const [dialog, setDialog] = useState<{
    isOpen: boolean;
    server: McpServerDto | null;
  }>({
    isOpen: false,
    server: null,
  });
  const [actionError, setActionError] = useState<string | null>(null);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  const servers = serversState.data ?? [];
  const tools = toolsState.data ?? [];

  function reloadAll() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.mcpServers });
    void queryClient.invalidateQueries({ queryKey: queryKeys.mcpTools });
  }

  async function removeServerNow(server: McpServerDto) {
    setActionError(null);
    try {
      await api.deleteMcpServer(server.id);
      reloadAll();
      showToast({ body: "Server removed", uniqueID: `delete-mcp-${server.id}` });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  function removeServer(server: McpServerDto) {
    ask({
      title: `Remove ${server.name}?`,
      description:
        "Its tools disappear from the gateway immediately. This cannot be undone.",
      actionLabel: "Remove server",
      onConfirm: () => removeServerNow(server),
    });
  }

  async function refreshServer(server: McpServerDto) {
    setActionError(null);
    setRefreshingId(server.id);
    try {
      await api.refreshMcpServer(server.id);
      reloadAll();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setRefreshingId(null);
    }
  }

  usePageDetail(
    () => `${servers.length} ${servers.length === 1 ? 'server' : 'servers'}`,
    [serversState.data],
  )

  usePageAction(
    () => (
      <Button
        label="New server"
        variant="primary"
        icon={<Icon icon={PlusIcon} />}
        onClick={() => setDialog({ isOpen: true, server: null })}
      />
    ),
    [],
  )

  return (
    <VStack gap={4}>
      {confirmDialog}
      <ErrorBanner
        message={serversState.error?.message ?? toolsState.error?.message ?? actionError}
      />
      <StatStrip
        stats={[
          { label: 'Servers', value: String(servers.length) },
          {
            label: 'Active',
            value: String(servers.filter((server) => server.is_active).length),
          },
          { label: 'Tools discovered', value: String(tools.length) },
          {
            label: 'Ready',
            value: String(servers.filter((server) => server.last_status === 'ready').length),
          },
        ]}
      />
      <SplitPage
        rail={
          <RailSection
            eyebrow="Catalogue"
            title="Tools"
            actions={
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                {tools.length}
              </span>
            }
          >
            {tools.length === 0 ? (
              <Text type="supporting" size="xs">
                No tools discovered yet. Refresh a server to pull its catalogue.
              </Text>
            ) : (
              <VStack gap={0}>
                {tools.map((tool) => (
                  <div key={`${tool.server}-${tool.name}`} className="border-b py-2.5 last:border-b-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-mono text-[11px] font-medium">{tool.name}</span>
                      <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.08em] text-muted-foreground">
                        {tool.server}
                      </span>
                    </div>
                    {tool.description ? (
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                        {tool.description}
                      </p>
                    ) : null}
                  </div>
                ))}
              </VStack>
            )}
          </RailSection>
        }
      >
        <Section padding={0}>
          <PanelHeader
            eyebrow="Integrations"
            title="Servers"
            description="MCP servers expose tools that clients can call through this gateway. Refresh after changing a server."
          />
          <Table
            data={servers as McpServerRow[]}
            idKey="id"
            density="spacious"
            dividers="rows"
            hasHover
            textOverflow="truncate"
            columns={[
              ...serverColumns,
              {
                key: "actions",
                header: "",
                width: pixel(112),
                renderCell: (server) => (
                  <HStack gap={2} justify="end">
                    <IconButton
                      label={`Refresh ${server.name}`}
                      tooltip={`Refresh ${server.name}`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={ArrowPathIcon} />}
                      onClick={() => refreshServer(server)}
                      isLoading={refreshingId === server.id}
                    />
                    <IconButton
                      label={`Edit ${server.name}`}
                      tooltip={`Edit ${server.name}`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={PencilSquareIcon} />}
                      onClick={() => setDialog({ isOpen: true, server })}
                    />
                    <IconButton
                      label={`Delete ${server.name}`}
                      tooltip={`Delete ${server.name}`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={TrashIcon} />}
                      onClick={() => removeServer(server)}
                    />
                  </HStack>
                ),
              },
            ]}
            emptyState={
              <EmptyState
                title="No MCP servers yet"
                description="Register a server to expose its tools through the gateway."
                isCompact
              />
            }
          />
        </Section>
      </SplitPage>
      {dialog.isOpen ? (
        <McpServerDialog
          key={dialog.server?.id ?? "new-mcp-server"}
          isOpen
          onOpenChange={(isOpen) => {
            if (!isOpen) setDialog({ isOpen: false, server: null });
          }}
          server={dialog.server}
          onSaved={() => {
            setDialog({ isOpen: false, server: null });
            reloadAll();
          }}
        />
      ) : null}
    </VStack>
  );
}
