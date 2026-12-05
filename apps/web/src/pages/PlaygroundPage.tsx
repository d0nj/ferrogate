import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from '@/components/ui/kit';
import {
  ChatComposer,
  ChatComposerInput,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
} from '@/components/ui/kit';
import { DropdownMenu } from '@/components/ui/kit';
import { HStack, VStack } from '@/components/ui/kit';
import { Text } from '@/components/ui/kit';

import { api, streamChatCompletion } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import type { ChatMessagePayload, StreamStats } from "@/api/types";
import { usePageAction } from "@/components/common/use-page-action";
import {
  PlaygroundControls,
  type PlaygroundSettings,
} from "@/components/playground/PlaygroundControls";
import {
  PromptTemplatePicker,
  type TemplatePickerValue,
} from "@/components/playground/PromptTemplatePicker";

interface Turn {
  role: "user" | "assistant";
  content: string;
}

const INITIAL_SETTINGS: PlaygroundSettings = {
  apiKey: "",
  model: "default",
  systemPrompt: "",
  temperature: 0.7,
  maxTokens: 1024,
};

function toPayloads(turns: Turn[], systemPrompt: string): ChatMessagePayload[] {
  const messages: ChatMessagePayload[] = [];
  if (systemPrompt.trim().length > 0) {
    messages.push({ role: "system", content: systemPrompt });
  }
  for (const turn of turns) {
    messages.push({ role: turn.role, content: turn.content });
  }
  return messages;
}

export function PlaygroundPage() {
  const [settings, setSettings] = useState<PlaygroundSettings>(INITIAL_SETTINGS);
  const [templates, setTemplates] = useState<TemplatePickerValue>({
    selection: null,
    variables: {},
  });
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [stats, setStats] = useState<StreamStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isMintingKey, setIsMintingKey] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const routesQuery = useQuery({
    queryKey: queryKeys.routes,
    queryFn: api.listRoutes,
  });
  const providersQuery = useQuery({
    queryKey: queryKeys.providers,
    queryFn: api.listProviders,
  });

  // Only an alias resolves to a routing target. A provider's upstream model ids
  // are what a route points *at*; offering them unqualified produced names the
  // proxy answers with "no routing target found".
  const models = useMemo(
    () =>
      [...new Set((routesQuery.data ?? []).map((route) => route.alias))].sort(),
    [routesQuery.data],
  );

  // `provider/model` resolves without a route, but only where the provider is
  // active and still lists the model — the same gate the resolver uses.
  const directModels = useMemo(
    () =>
      (providersQuery.data ?? [])
        .filter((provider) => provider.is_active && provider.models.length > 0)
        .map((provider) => ({ provider: provider.name, models: provider.models }))
        .sort((a, b) => a.provider.localeCompare(b.provider)),
    [providersQuery.data],
  );

  const isModelsLoading = routesQuery.isPending || providersQuery.isPending;
  const modelsError =
    routesQuery.error?.message ?? providersQuery.error?.message ?? null;
  const statusMessage = error ?? modelsError;

  const directModelIds = useMemo(
    () =>
      directModels.flatMap((group) =>
        group.models.map((model) => `${group.provider}/${model}`),
      ),
    [directModels],
  );
  const selectableModels = useMemo(
    () => [...new Set([...models, ...directModelIds])],
    [models, directModelIds],
  );

  // An alias or direct model that disappeared must not stay selected. Derived,
  // not stored: a reset effect would re-render the whole chat on every refetch.
  const activeModel =
    settings.model && selectableModels.includes(settings.model)
      ? settings.model
      : models.includes("default")
        ? "default"
        : selectableModels[0] || "";
  const hasModels = selectableModels.length > 0;

  useEffect(() => () => abortRef.current?.abort(), []);

  const updateSettings = useCallback((next: Partial<PlaygroundSettings>) => {
    setSettings((current) => ({ ...current, ...next }));
  }, []);

  // Mint once per session so repeated sends reuse the same key.
  const keyRef = useRef<string | null>(null);

  const mintPlaygroundKey = useCallback(async () => {
    if (keyRef.current) {
      updateSettings({ apiKey: keyRef.current });
      return;
    }
    setIsMintingKey(true);
    setError(null);
    try {
      const { plaintext_key } = await api.createPlaygroundKey();
      keyRef.current = plaintext_key;
      updateSettings({ apiKey: plaintext_key });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not create a playground key",
      );
    } finally {
      setIsMintingKey(false);
    }
  }, [updateSettings]);

  const send = useCallback(
    async (content: string) => {
      if (isStreaming || content.trim().length === 0) return;

      const userTurn: Turn = { role: "user", content };
      const history = [...turns, userTurn];
      setTurns([...history, { role: "assistant", content: "" }]);
      setDraft("");
      setError(null);
      setStats(null);

      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const writeAssistant = (text: string) =>
        setTurns((current) => {
          const next = [...current];
          const last = next[next.length - 1];
          if (last && last.role === "assistant") {
            next[next.length - 1] = { ...last, content: text };
          }
          return next;
        });

      try {
        await streamChatCompletion({
          apiKey: settings.apiKey,
          model: activeModel,
          messages: toPayloads(history, settings.systemPrompt),
          temperature: settings.temperature,
          maxTokens: settings.maxTokens,
          signal: controller.signal,
          template: templates.selection?.slug,
          templateVersion: templates.selection?.version ?? undefined,
          templateVariables: templates.variables,
          onDelta: writeAssistant,
          onStats: setStats,
        });
      } catch (cause) {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Stream failed");
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [isStreaming, settings, activeModel, templates, turns],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const clear = useCallback(() => {
    abortRef.current?.abort();
    setTurns([]);
    setStats(null);
    setError(null);
  }, []);

  usePageAction(
    () => (
      <Button
        label="New chat"
        variant="secondary"
        isDisabled={isStreaming || turns.length === 0}
        onClick={clear}
      />
    ),
    [isStreaming, turns.length, clear],
  );

  const settingsPanel = (
    <PlaygroundControls
      settings={settings}
      onChange={updateSettings}
      isStreaming={isStreaming}
      stats={stats}
      isTemplateSelected={templates.selection !== null}
      onUseSavedKey={() => void mintPlaygroundKey()}
      isMintingKey={isMintingKey}
    />
  );

  return (
    <>
      <div className="grid min-h-[calc(100dvh-13rem)] grid-cols-1 overflow-hidden border bg-card lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="flex min-h-[520px] min-w-0 flex-col">
          <div className="flex-1 overflow-y-auto p-6">
            {turns.length > 0 ? (
              <ChatMessageList isStreaming={isStreaming}>
                {turns.map((turn, index) => (
                  <ChatMessage key={index} sender={turn.role}>
                    <ChatMessageBubble>{turn.content || " "}</ChatMessageBubble>
                  </ChatMessage>
                ))}
              </ChatMessageList>
            ) : (
              <div className="flex h-full items-center justify-center">
                <VStack gap={3} hAlign="start" className="max-w-md">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                    Prompt console
                  </span>
                  <Text as="h2" className="font-display text-[30px] leading-[1.1] font-semibold">
                    Test routing before you ship.
                  </Text>
                  <Text color="secondary">
                    Send a prompt through the real proxy. Tokens, cost and latency update in the
                    run panel on the right.
                  </Text>
                  <div className="mt-2 h-px w-12 bg-primary" />
                </VStack>
              </div>
            )}
          </div>
          <div className="border-t p-4">
            <ChatComposer
              value={draft}
              onChange={setDraft}
              onSubmit={(value) => void send(value)}
              onStop={stop}
              isStopShown={isStreaming}
              placeholder={activeModel ? `Message ${activeModel}` : 'Type a message'}
              input={
                <ChatComposerInput
                  value={draft}
                  onChange={setDraft}
                  label="Message input"
                  maxRows={10}
                  placeholder={activeModel ? `Message ${activeModel}` : 'Type a message'}
                  style={{ minHeight: 72 }}
                />
              }
              footerActions={
                <HStack gap={2} vAlign="center">
                  <DropdownMenu
                    button={{
                      label: isModelsLoading
                        ? 'Loading models'
                        : hasModels
                          ? activeModel || 'Select model'
                          : 'No models configured',
                      variant: 'secondary',
                      size: 'sm',
                      isDisabled: !hasModels,
                    }}
                    menuWidth={360}
                    items={[
                      {
                        type: 'section',
                        id: 'aliases',
                        title: 'Routing aliases',
                        items: models.map((alias) => ({
                          label: alias,
                          onClick: () => updateSettings({ model: alias }),
                        })),
                      },
                      ...directModels.map((group) => ({
                        type: 'section' as const,
                        id: group.provider,
                        title: group.provider,
                        items: group.models
                          .filter((model) => !models.includes(`${group.provider}/${model}`))
                          .map((model) => ({
                            label: model,
                            onClick: () => updateSettings({ model: `${group.provider}/${model}` }),
                          })),
                      })),
                    ]}
                  />
                </HStack>
              }
              status={statusMessage ? { type: 'error', message: statusMessage } : undefined}
            />
          </div>
        </section>
        <aside className="flex flex-col border-t lg:border-t-0 lg:border-l">
          <div className="border-b p-4">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
              Run parameters
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <VStack gap={5}>
              {settingsPanel}
              <PromptTemplatePicker value={templates} onChange={setTemplates} />
            </VStack>
          </div>
        </aside>
      </div>
    </>
  );
}
