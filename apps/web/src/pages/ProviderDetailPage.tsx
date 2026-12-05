import { useState } from "react";

import { useParams, useRouter } from "@tanstack/react-router";

import { Badge } from '@/components/ui/kit';
import { Breadcrumbs, BreadcrumbItem } from '@/components/ui/kit';
import { Button } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/kit';
import { Heading } from '@/components/ui/kit';
import { Icon } from '@/components/ui/kit';
import { HStack } from '@/components/ui/kit';
import { Section } from '@/components/ui/kit';
import { StackItem } from '@/components/ui/kit';
import { Spinner } from '@/components/ui/kit';
import { Card } from '@/components/ui/kit';
import { Grid } from '@/components/ui/kit';
import { Item } from '@/components/ui/kit';
import { TextInput } from '@/components/ui/kit';
import { Text } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';

import { api } from "@/api/client";
import { ErrorBanner } from "@/components/common/ErrorBanner";
import { PanelHeader } from "@/components/common/PanelHeader";
import { DetailRow, RailSection, SplitPage } from "@/components/common/PageLayout";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { ProviderKeysSection } from "@/components/routing/ProviderKeysSection";
import { ProviderDialog } from "@/components/routing/ProviderDialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TrashIcon } from "@heroicons/react/24/outline";
import { queryKeys } from "@/api/queryKeys";
import { useToast } from '@/components/ui/kit';

/**
 * Four grid rows (44px cells + 8px gaps) so the cap lands on a row boundary
 * instead of slicing a cell in half.
 */
const MODEL_CELL_HEIGHT = 44;
const MODEL_CELL_GAP = 8;
const MODEL_LIST_ROWS = 4;
const MODEL_LIST_MAX_HEIGHT =
  MODEL_CELL_HEIGHT * MODEL_LIST_ROWS + MODEL_CELL_GAP * (MODEL_LIST_ROWS - 1);

export function ProviderDetailPage() {
  const { providerId } = useParams({ from: "/routing/$providerId" });
  const router = useRouter();
  const showToast = useToast();
  const { ask, dialog } = useConfirmDialog();

  const queryClient = useQueryClient();

  const providersState = useQuery({
    queryKey: queryKeys.providers,
    queryFn: api.listProviders,
  });
  const provider = (providersState.data ?? []).find((row) => row.id === providerId);

  const [isEditing, setIsEditing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [newModel, setNewModel] = useState("");
  const [modelFilter, setModelFilter] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  // Large catalogues (OpenRouter, NVIDIA NIM) run to 500+ models; filter before capping.
  const allModels = provider?.models ?? [];
  const needle = modelFilter.trim().toLowerCase();
  const visibleModels = needle
    ? allModels.filter((model) => model.toLowerCase().includes(needle))
    : allModels;

  function reload() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.providers });
  }

  async function syncModels() {
    if (!provider) return;
    setIsSyncing(true);
    setActionError(null);
    try {
      const result = await api.syncProviderModels(provider.id);
      reload();
      showToast({
        body:
          result.removed_count > 0
            ? `Synced: ${result.added_count} added, ${result.removed_count} removed`
            : `Synced: ${result.added_count} added`,
        uniqueID: `sync-models-${provider.id}`,
      });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsSyncing(false);
    }
  }

  async function removeModel(model: string) {
    if (!provider) return;
    setActionError(null);
    try {
      await api.updateProvider(provider.id, {
        models: provider.models.filter((known) => known !== model),
      });
      reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  async function addModel() {
    if (!provider) return;
    const trimmed = newModel.trim();
    if (!trimmed || provider.models.includes(trimmed)) return;
    setActionError(null);
    try {
      await api.updateProvider(provider.id, {
        models: [...provider.models, trimmed].sort(),
      });
      setNewModel("");
      reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  async function deleteProviderNow() {
    if (!provider) return;
    setActionError(null);
    try {
      await api.deleteProvider(provider.id);
      showToast({ body: "Provider deleted", uniqueID: `delete-provider-${provider.id}` });
      await router.navigate({ to: "/routing" });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  if (providersState.isLoading) {
    return (
      <VStack padding={6} align="center">
        <Spinner label="Loading provider" />
      </VStack>
    );
  }

  if (!provider) {
    return (
      <VStack gap={4}>
        <Breadcrumbs>
          <BreadcrumbItem href="/routing">Routing</BreadcrumbItem>
          <BreadcrumbItem>Not found</BreadcrumbItem>
        </Breadcrumbs>
        <EmptyState title="This provider no longer exists." />
      </VStack>
    );
  }

  return (
    <VStack gap={6}>
      {dialog}
      <Breadcrumbs>
        <BreadcrumbItem href="/routing">Routing</BreadcrumbItem>
        <BreadcrumbItem>{provider.name}</BreadcrumbItem>
      </Breadcrumbs>
      <HStack gap={3} vAlign="center" wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>{provider.name}</Heading>
          <HStack gap={2} vAlign="center">
            <Badge variant="blue" label={provider.provider_type} />
            {provider.api_dialect === "responses" ? (
              <Badge variant="purple" label="responses" />
            ) : null}
            <Badge
              variant={provider.is_active ? "success" : "neutral"}
              label={provider.is_active ? "Active" : "Paused"}
            />
          </HStack>
        </VStack>
        <HStack gap={2}>
          <Button label="Edit" variant="secondary" onClick={() => setIsEditing(true)} />
          <Button
            label="Delete"
            variant="destructive"
            onClick={() =>
              ask({
                title: `Delete ${provider.name}?`,
                description:
                  "Its routing rules and provider keys are removed with it. This cannot be undone.",
                actionLabel: "Delete provider",
                onConfirm: deleteProviderNow,
              })
            }
          />
        </HStack>
      </HStack>
      <ErrorBanner message={actionError} />
      <SplitPage
        rail={
          <RailSection eyebrow="Endpoint" title="Connection">
            <DetailRow label="Base URL" value={provider.base_url} mono />
            <DetailRow label="API key" value={provider.api_key_masked || "—"} mono />
            <DetailRow label="Dialect" value={provider.api_dialect} />
            <DetailRow
              label="Timeout"
              value={`${Math.round(provider.timeout_ms / 100) / 10}s`}
              mono
            />
            <DetailRow label="Pool keys" value={String(provider.pool_key_count)} />
            <DetailRow label="Provider ID" value={provider.id} mono />
          </RailSection>
        }
      >
        <Section padding={0}>
          <PanelHeader
            eyebrow="Catalogue"
            title="Models"
            description="Models this provider accepts. Syncing replaces the list with what the provider reports."
            actions={
              <HStack gap={2} vAlign="center">
                <Badge variant="neutral" label={`${provider.models.length}`} />
                <Button
                  label="Sync from provider"
                  variant="secondary"
                  size="sm"
                  onClick={syncModels}
                  isLoading={isSyncing}
                />
              </HStack>
            }
          />
          <div className="p-4">
            <VStack gap={3}>
              {provider.models.length === 0 ? (
                <EmptyState title="No models yet. Sync from the provider or add one below." />
              ) : (
                <VStack gap={2}>
                  {provider.models.length > 8 ? (
                    <HStack gap={2} vAlign="end">
                      <StackItem size="fill">
                        <TextInput
                          label="Filter models"
                          value={modelFilter}
                          onChange={setModelFilter}
                          placeholder={`Search ${provider.models.length} models`}
                          hasClear
                        />
                      </StackItem>
                      {needle ? (
                        <Text type="supporting" size="sm" hasTabularNumbers>
                          {visibleModels.length} of {provider.models.length}
                        </Text>
                      ) : null}
                    </HStack>
                  ) : null}
                  {visibleModels.length === 0 ? (
                    <Text type="supporting" size="sm">
                      No model matches “{modelFilter}”.
                    </Text>
                  ) : (
                    <VStack
                      width="100%"
                      height={MODEL_LIST_MAX_HEIGHT}
                      isScrollable
                    >
                      <Grid columns={{ minWidth: 260, max: 3 }} gap={2}>
                        {visibleModels.map((model) => (
                          <Card key={model} padding={1} variant="muted">
                            <Item
                              label={model}
                              labelLines={1}
                              density="compact"
                              endContent={
                                <Button
                                  label={`Remove ${model}`}
                                  variant="ghost"
                                  size="sm"
                                  isIconOnly
                                  icon={<Icon icon={TrashIcon} size="sm" />}
                                  onClick={() => void removeModel(model)}
                                />
                              }
                            />
                          </Card>
                        ))}
                      </Grid>
                    </VStack>
                  )}
                </VStack>
              )}
              <HStack gap={2} vAlign="end">
                <TextInput
                  label="Add a model"
                  value={newModel}
                  onChange={setNewModel}
                  placeholder="gpt-4o"
                />
                <Button
                  label="Add"
                  variant="primary"
                  size="sm"
                  onClick={() => void addModel()}
                  isDisabled={newModel.trim() === ""}
                />
              </HStack>
            </VStack>
          </div>
        </Section>
        <Section padding={0}>
          <PanelHeader
            eyebrow="Credentials"
            title="Key pool"
            description="Rotated automatically when a credential fails. Models restrict what this key can serve."
          />
          <div className="p-4">
            <ProviderKeysSection provider={provider} />
          </div>
        </Section>
      </SplitPage>
      <ProviderDialog
        isOpen={isEditing}
        onOpenChange={setIsEditing}
        provider={provider}
        onSaved={() => {
          setIsEditing(false);
          reload();
        }}
      />
    </VStack>
  );
}
