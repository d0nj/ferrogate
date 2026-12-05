import { useState } from "react";

import { Badge } from '@/components/ui/kit';
import { Button } from '@/components/ui/kit';
import { Section } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/kit';
import { Code } from '@/components/ui/kit';
import { HStack } from '@/components/ui/kit';
import { Icon } from '@/components/ui/kit';
import { IconButton } from '@/components/ui/kit';
import { pixel, proportional, Table } from '@/components/ui/kit';
import type { TableColumn } from '@/components/ui/kit';
import { Text } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';
import { PencilSquareIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/outline";

import { api } from "@/api/client";
import type { GuardrailDto } from "@/api/types";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { ErrorBanner } from "@/components/common/ErrorBanner";
import { PanelHeader } from "@/components/common/PanelHeader";
import { StatStrip } from "@/components/common/StatStrip";
import { useToast } from '@/components/ui/kit';
import { usePageAction } from "@/components/common/use-page-action";
import { usePageDetail } from "@/components/common/use-page-detail";
import { GuardrailDialog } from "@/components/guardrails/GuardrailDialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";

type GuardrailRow = GuardrailDto & Record<string, unknown>;

const guardrailColumns: TableColumn<GuardrailRow>[] = [
  {
    key: "name",
    header: "Guardrail",
    width: proportional(1.2, { minWidth: 160 }),
    renderCell: (rule) => <Text weight="semibold">{rule.name}</Text>,
  },
  {
    key: "phase",
    header: "Phase",
    width: pixel(100),
    renderCell: (rule) => (
      <Badge
        variant={rule.phase === "input" ? "blue" : "cyan"}
        label={rule.phase}
      />
    ),
  },
  {
    key: "rule_type",
    header: "Type",
    width: pixel(150),
    renderCell: (rule) => <Badge variant="neutral" label={rule.rule_type} />,
  },
  {
    key: "pattern",
    header: "Pattern",
    width: proportional(1.4, { minWidth: 180 }),
    renderCell: (rule) =>
      rule.pattern ? (
        <Code>{rule.pattern}</Code>
      ) : (
        <Text type="supporting" size="sm">
          Built-in detector
        </Text>
      ),
  },
  {
    key: "action",
    header: "Action",
    width: pixel(100),
    renderCell: (rule) => (
      <Badge
        variant={
          rule.action === "block"
            ? "error"
            : rule.action === "redact"
              ? "warning"
              : "neutral"
        }
        label={rule.action}
      />
    ),
  },
  {
    key: "priority",
    header: "Priority",
    align: "end",
    width: pixel(90),
    renderCell: (rule) => (
      <Text size="sm" hasTabularNumbers>
        {rule.priority}
      </Text>
    ),
  },
  {
    key: "is_active",
    header: "Status",
    width: pixel(90),
    renderCell: (rule) => (
      <Badge
        variant={rule.is_active ? "success" : "neutral"}
        label={rule.is_active ? "Active" : "Paused"}
      />
    ),
  },
];

export function GuardrailsPage() {
  const showToast = useToast();
  const { ask, dialog: confirmDialog } = useConfirmDialog();
  const queryClient = useQueryClient();
  const guardrailsState = useQuery({
    queryKey: queryKeys.guardrails,
    queryFn: api.listGuardrails,
  });
  const [dialog, setDialog] = useState<{
    isOpen: boolean;
    guardrail: GuardrailDto | null;
  }>({
    isOpen: false,
    guardrail: null,
  });
  const [actionError, setActionError] = useState<string | null>(null);

  const guardrails = guardrailsState.data ?? [];

  async function removeGuardrailNow(guardrail: GuardrailDto) {
    setActionError(null);
    try {
      await api.deleteGuardrail(guardrail.id);
      void queryClient.invalidateQueries({ queryKey: queryKeys.guardrails });
      showToast({ body: "Guardrail deleted", uniqueID: `delete-guardrail-${guardrail.id}` });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  function removeGuardrail(guardrail: GuardrailDto) {
    ask({
      title: `Delete ${guardrail.name}?`,
      description:
        "Requests are no longer checked against this rule. This cannot be undone.",
      actionLabel: "Delete rule",
      onConfirm: () => removeGuardrailNow(guardrail),
    });
  }

  usePageDetail(
    () => `${guardrails.length} ${guardrails.length === 1 ? 'rule' : 'rules'}`,
    [guardrailsState.data],
  )

  usePageAction(
    () => (
      <Button
        label="New guardrail"
        variant="primary"
        icon={<Icon icon={PlusIcon} />}
        onClick={() => setDialog({ isOpen: true, guardrail: null })}
      />
    ),
    [],
  )

  return (
    <VStack gap={4}>
      {confirmDialog}
      <ErrorBanner message={guardrailsState.error?.message ?? actionError} />
      <StatStrip
        stats={[
          { label: 'Rules', value: String(guardrails.length) },
          {
            label: 'Active',
            value: String(guardrails.filter((rule) => rule.is_active).length),
          },
          {
            label: 'Blocking',
            value: String(guardrails.filter((rule) => rule.action === 'block').length),
          },
          {
            label: 'Redacting',
            value: String(guardrails.filter((rule) => rule.action === 'redact').length),
          },
        ]}
      />
      <Section padding={0}>
        <PanelHeader
          eyebrow="Policy"
          title="Guardrail rules"
          description="Checks run in priority order. Blocking rules stop the request; redaction rewrites the payload."
        />
        <Table
          data={guardrails as GuardrailRow[]}
          idKey="id"
          density="spacious"
          dividers="rows"
          hasHover
          textOverflow="truncate"
            columns={[
              ...guardrailColumns,
              {
                key: "actions",
                header: "",
                width: pixel(96),
                renderCell: (rule) => (
                  <HStack gap={2} justify="end">
                    <IconButton
                      label={`Edit ${rule.name}`}
                      tooltip={`Edit ${rule.name}`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={PencilSquareIcon} />}
                      onClick={() =>
                        setDialog({ isOpen: true, guardrail: rule })
                      }
                    />
                    <IconButton
                      label={`Delete ${rule.name}`}
                      tooltip={`Delete ${rule.name}`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={TrashIcon} />}
                      onClick={() => removeGuardrail(rule)}
                    />
                  </HStack>
                ),
              },
            ]}
            emptyState={
              <EmptyState
                title="No guardrail rules yet"
                description="Add a rule to block, redact or flag matched traffic."
                isCompact
              />
            }
          />
      </Section>
      {dialog.isOpen ? (
        <GuardrailDialog
          key={dialog.guardrail?.id ?? "new-guardrail"}
          isOpen
          onOpenChange={(isOpen) => {
            if (!isOpen) setDialog({ isOpen: false, guardrail: null });
          }}
          guardrail={dialog.guardrail}
          onSaved={() => {
            setDialog({ isOpen: false, guardrail: null });
            void guardrailsState.refetch();
          }}
        />
      ) : null}
    </VStack>
  );
}
