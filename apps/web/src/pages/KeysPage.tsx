import { useMemo, useState } from "react";

import { Button } from '@/components/ui/kit';
import { Icon } from '@/components/ui/kit';
import { Section } from '@/components/ui/kit';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@/components/ui/kit';
import { HStack } from '@/components/ui/kit';
import { TextInput } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';
import { PlusIcon } from "@heroicons/react/24/outline";

import { api } from "@/api/client";
import type { VirtualKeyDto } from "@/api/types";
import { ErrorBanner } from "@/components/common/ErrorBanner";
import { PanelHeader } from "@/components/common/PanelHeader";
import { RailSection, SplitPage } from "@/components/common/PageLayout";
import { StatStrip } from "@/components/common/StatStrip";
import { useToast } from '@/components/ui/kit';
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { usePageAction } from "@/components/common/use-page-action";
import { usePageDetail } from "@/components/common/use-page-detail";
import { CreateKeyDialog } from "@/components/keys/CreateKeyDialog";
import { EditKeyDialog } from "@/components/keys/EditKeyDialog";
import { KeyBudgetSummary } from "@/components/keys/KeyBudgetSummary";
import { KeysTable } from "@/components/keys/KeysTable";
import { TeamsStrip } from "@/components/keys/TeamsStrip";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import { formatUsd } from "@/utils/format";

function collectModels(keys: VirtualKeyDto[]): string[] {
  const models = new Set<string>();
  for (const key of keys) {
    for (const model of key.allowed_models) models.add(model);
  }
  return [...models].sort();
}

function collectTags(keys: VirtualKeyDto[]): string[] {
  const tags = new Set<string>();
  for (const key of keys) {
    for (const tag of key.tags) tags.add(tag);
  }
  return [...tags].sort();
}

function collectMcp(keys: VirtualKeyDto[]): string[] {
  const servers = new Set<string>();
  for (const key of keys) {
    for (const server of key.allowed_mcp) servers.add(server);
  }
  return [...servers].sort();
}

export function KeysPage() {
  const showToast = useToast();
  const queryClient = useQueryClient();
  const { ask, dialog } = useConfirmDialog();
  const keysState = useQuery({
    queryKey: queryKeys.keys,
    queryFn: api.listKeys,
  });
  const [isCreateOpen, setCreateOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<VirtualKeyDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");

  const data = keysState.data ?? null;
  const keys = useMemo(() => keysState.data ?? [], [keysState.data]);
  const filteredKeys = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return keys.filter((key) => {
      if (status === "active" && !key.is_active) return false;
      if (status === "inactive" && key.is_active) return false;
      if (!needle) return true;
      return (
        key.name.toLowerCase().includes(needle) ||
        key.key_prefix.toLowerCase().includes(needle) ||
        (key.team_name ?? "").toLowerCase().includes(needle)
      );
    });
  }, [keys, search, status]);

  function invalidateKeys() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.keys });
  }

  usePageDetail(
    () => {
      const active = keys.filter((key) => key.is_active).length;
      return `${keys.length} ${keys.length === 1 ? 'key' : 'keys'} · ${active} active`;
    },
    [data],
  )

  usePageAction(
    () => (
      <Button
        label="Create key"
        variant="primary"
        icon={<Icon icon={PlusIcon} />}
        onClick={() => setCreateOpen(true)}
      />
    ),
    [],
  )

  async function toggleActive(key: VirtualKeyDto, isActive: boolean) {
    setActionError(null);
    try {
      await api.updateKey(key.id, { is_active: isActive });
      invalidateKeys();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  async function revokeNow(key: VirtualKeyDto) {
    setActionError(null);
    try {
      await api.deleteKey(key.id);
      invalidateKeys();
      showToast({ body: "Key revoked", uniqueID: `revoke-key-${key.id}` });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  function revoke(key: VirtualKeyDto) {
    ask({
      title: `Revoke ${key.name}?`,
      description:
        "Requests using this key stop working immediately. This cannot be undone.",
      actionLabel: "Revoke key",
      onConfirm: () => revokeNow(key),
    });
  }

  const totalSpend = keys.reduce((total, key) => total + key.spent_usd, 0)
  const budgeted = keys.filter((key) => key.budget_usd !== null && key.budget_usd > 0)

  return (
    <VStack gap={4}>
      {dialog}
      <ErrorBanner message={keysState.error?.message ?? actionError} />
      <StatStrip
        stats={[
          { label: 'Keys', value: String(keys.length) },
          { label: 'Active', value: String(keys.filter((key) => key.is_active).length) },
          { label: 'Lifetime spend', value: formatUsd(totalSpend) },
          {
            label: 'Budgeted',
            value: `${budgeted.length}/${keys.length}`,
            detail: 'Keys with a configured cap',
          },
        ]}
      />
      <SplitPage
        rail={
          <>
            <RailSection eyebrow="Budget" title="Spend ledger">
              <KeyBudgetSummary keys={keys} />
            </RailSection>
            <RailSection eyebrow="Allocation" title="Teams">
              <TeamsStrip />
            </RailSection>
          </>
        }
      >
        <Section padding={0}>
          <PanelHeader
            eyebrow="Credentials"
            title="Virtual keys"
            description="Each key enforces its own budget, rate limits and model allowlist at the proxy."
          />
          <HStack gap={3} vAlign="end" wrap="wrap" className="border-b p-3">
            <TextInput
              label="Search"
              value={search}
              onChange={setSearch}
              placeholder="Search keys"
              width={288}
            />
            <SegmentedControl
              label="Key status"
              size="sm"
              value={status}
              onChange={(next) => setStatus(next as typeof status)}
            >
              <SegmentedControlItem value="all" label="All" />
              <SegmentedControlItem value="active" label="Active" />
              <SegmentedControlItem value="inactive" label="Inactive" />
            </SegmentedControl>
            <span className="ml-auto self-center font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
              {filteredKeys.length} shown
            </span>
          </HStack>
          <KeysTable
            keys={filteredKeys}
            onToggleActive={toggleActive}
            onEdit={setEditingKey}
            onRevoke={revoke}
          />
        </Section>
      </SplitPage>
      <CreateKeyDialog
        isOpen={isCreateOpen}
        onOpenChange={setCreateOpen}
        models={collectModels(keys)}
        allTags={collectTags(keys)}
        allMcp={collectMcp(keys)}
        onCreated={invalidateKeys}
      />
      {editingKey ? (
        <EditKeyDialog
          key={editingKey.id}
          isOpen
          onOpenChange={(isOpen) => {
            if (!isOpen) setEditingKey(null);
          }}
          virtualKey={editingKey}
          models={collectModels(keys)}
          allTags={collectTags(keys)}
          allMcp={collectMcp(keys)}
          onSaved={() => {
            setEditingKey(null);
            invalidateKeys();
          }}
        />
      ) : null}
    </VStack>
  );
}
