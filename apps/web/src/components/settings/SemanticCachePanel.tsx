import { useState } from "react";

import { Button } from '@/components/ui/kit';
import { HStack } from '@/components/ui/kit';
import { Icon } from '@/components/ui/kit';
import { NumberInput } from '@/components/ui/kit';
import { Selector } from '@/components/ui/kit';
import { Text } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';
import { ArrowPathIcon, TrashIcon } from "@heroicons/react/24/outline";

import { api } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import { ErrorBanner } from "@/components/common/ErrorBanner";
import { DetailRow } from "@/components/common/PageLayout";
import type { ProviderDto } from "@/api/types";
import { formatNumber } from "@/utils/format";
import { useQuery, useQueryClient } from "@tanstack/react-query";

/// Models offered for embeddings: every model on an active provider, plus
/// whatever is already selected so a stored value never disappears from the list.
function embeddingOptions(
  providers: ProviderDto[],
  selected: string | null | undefined,
) {
  const preferred = new Map<string, string>();
  const rest = new Map<string, string>();

  for (const provider of providers) {
    if (!provider.is_active) continue;
    for (const model of provider.models) {
      const target = /embed/i.test(model) ? preferred : rest;
      const value = `${provider.name}/${model}`;
      if (!target.has(value)) target.set(value, provider.name);
    }
  }

  // Embedding-shaped ids first; everything else stays selectable because the
  // proxy routes by name and an unfamiliar id may still serve embeddings.
  const seen = preferred.size > 0 ? preferred : rest;
  if (selected && !seen.has(selected)) seen.set(selected, 'current');

  return [...seen].map(([value, provider]) => ({
    value,
    label: provider === 'current' ? value : value.slice(provider.length + 1),
    description: provider === 'current' ? 'Currently selected' : provider,
  }));
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

export function SemanticCachePanel() {
  const queryClient = useQueryClient();
  const statsState = useQuery({
    queryKey: queryKeys.semanticStats,
    queryFn: api.getSemanticStats,
  });
  const providersState = useQuery({
    queryKey: queryKeys.providers,
    queryFn: api.listProviders,
  });
  const { data, isLoading } = statsState;
  const error = statsState.error?.message ?? null;
  const [editedThreshold, setEditedThreshold] = useState<
    number | null | undefined
  >(undefined);
  const threshold =
    editedThreshold === undefined
      ? data
        ? roundTwo(data.threshold)
        : null
      : editedThreshold;
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [clearedAt, setClearedAt] = useState<string | null>(null);
  const [isSavingModel, setIsSavingModel] = useState(false);

  async function saveThreshold() {
    setActionError(null);
    if (
      threshold === null ||
      Number.isNaN(threshold) ||
      threshold < 0.5 ||
      threshold > 1
    ) {
      setActionError("Threshold must be between 0.50 and 1.00.");
      return;
    }
    setIsSaving(true);
    try {
      const updated = await api.putSemanticThreshold(roundTwo(threshold));
      setEditedThreshold(roundTwo(updated.threshold));
      void queryClient.invalidateQueries({ queryKey: queryKeys.semanticStats });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsSaving(false);
    }
  }

  async function saveEmbeddingModel(next: string | null) {
    setActionError(null);
    setIsSavingModel(true);
    try {
      await api.putSemanticEmbeddingModel(next);
      void queryClient.invalidateQueries({ queryKey: queryKeys.semanticStats });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsSavingModel(false);
    }
  }

  async function clearSemantic() {
    setActionError(null);
    setClearedAt(null);
    setIsClearing(true);
    try {
      await api.clearSemanticCache();
      setClearedAt(new Date().toLocaleTimeString());
      void queryClient.invalidateQueries({ queryKey: queryKeys.semanticStats });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsClearing(false);
    }
  }

  const stats = data;
  // The backend refuses every mutation without QDRANT_URL, so the controls must
  // not offer them; the panel explains why instead of silently failing.
  const isEnabled = stats?.qdrant_configured ?? false;

  return (
    <VStack gap={3}>
      <HStack hAlign="end" gap={2}>
        <Button
          label="Refresh"
          variant="ghost"
          size="sm"
          icon={<Icon icon={ArrowPathIcon} />}
          onClick={() => void statsState.refetch()}
          isLoading={isLoading}
        />
        <Button
          label="Clear semantic cache"
          variant="secondary"
          size="sm"
          icon={<Icon icon={TrashIcon} />}
          onClick={clearSemantic}
          isDisabled={!isEnabled}
          isLoading={isClearing}
        />
      </HStack>
      <ErrorBanner message={error ?? actionError} />
      <div className="grid gap-4 md:grid-cols-2">
        <VStack gap={2}>
          <HStack gap={2} vAlign="end">
            <NumberInput
              label="Similarity threshold"
              value={threshold}
              min={0.5}
              max={1}
              step={0.01}
              onChange={setEditedThreshold}
              isDisabled={isLoading || isSaving || !isEnabled}
            />
            <Button
              label="Save"
              variant="primary"
              size="sm"
              onClick={saveThreshold}
              isLoading={isSaving}
              isDisabled={threshold === null || !isEnabled}
            />
          </HStack>
          <Text type="supporting" size="xs">
            Minimum cosine similarity for a semantic hit.
          </Text>
        </VStack>
        <VStack gap={2}>
          <Selector
            label="Embedding model"
            options={embeddingOptions(providersState.data ?? [], stats?.embedding_model)}
            value={stats?.embedding_model ?? null}
            onChange={(next) => void saveEmbeddingModel(next ?? null)}
            hasClear
            hasSearch
            placeholder={isSavingModel ? "Saving…" : "Select an embedding model"}
            isDisabled={isLoading || isSavingModel || !isEnabled}
          />
          <Text type="supporting" size="xs">
            Routed through this gateway like any other embeddings call.
          </Text>
        </VStack>
      </div>
      <div>
        <DetailRow
          label="Cached entries"
          value={stats ? formatNumber(stats.entries) : "—"}
          mono
        />
        <DetailRow
          label="Semantic hits"
          value={stats ? formatNumber(stats.hits) : "—"}
          mono
        />
        <DetailRow
          label="Backend"
          value={
            !stats
              ? "—"
              : stats.qdrant_configured
                ? stats.backend
                : "sqlite (Qdrant disabled)"
          }
        />
      </div>
      <Text type="supporting" size="xs">
        Embedding similarity matches are served without an upstream call.
        {clearedAt ? ` Last cleared at ${clearedAt}.` : ""}
      </Text>
    </VStack>
  );
}
