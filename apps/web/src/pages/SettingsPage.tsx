import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { HStack, Text, Switch, VStack } from '@/components/ui/kit';

import { api } from "@/api/client";
import { ErrorBanner } from "@/components/common/ErrorBanner";
import { PanelHeader } from "@/components/common/PanelHeader";
import { DetailRow, RailSection, SplitPage } from "@/components/common/PageLayout";
import { CachePanel } from "@/components/settings/CachePanel";
import { SemanticCachePanel } from "@/components/settings/SemanticCachePanel";

const SECTIONS = [
  { id: "response-cache", label: "Response cache", meta: "Memory" },
  { id: "semantic-cache", label: "Semantic cache", meta: "Embeddings" },
  { id: "prompt-privacy", label: "Prompt storage", meta: "Privacy" },
];

function RedactPromptsSetting() {
  const [value, setValue] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    api
      .getSettings()
      .then((settings) => {
        if (isCurrent) setValue(settings.redact_prompts);
      })
      .catch((cause: unknown) => {
        if (isCurrent)
          setError(cause instanceof Error ? cause.message : String(cause));
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  async function toggle(next: boolean) {
    setValue(next);
    setError(null);
    try {
      await api.putSettings({ redact_prompts: next });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setValue(!next);
    }
  }

  return (
    <VStack gap={3}>
      <ErrorBanner message={error} />
      <HStack hAlign="between" vAlign="center" gap={4} wrap="wrap">
        <VStack gap={0.5}>
          <Text weight="semibold">Redact prompts in stored logs</Text>
          <Text type="supporting" size="sm">
            Message contents are stripped before a request log is written. Routing metadata is
            kept.
          </Text>
        </VStack>
        <Switch
          label="Redact prompts in logs"
          isLabelHidden
          value={value ?? false}
          onChange={toggle}
          isDisabled={value === null}
        />
      </HStack>
    </VStack>
  );
}

export function SettingsPage() {
  return (
    <SplitPage
      side="start"
      rail={
        <>
        <RailSection eyebrow="Index" title="Gateway settings">
          <nav aria-label="Settings sections" className="flex flex-col">
            {SECTIONS.map((section, index) => (
              <button
                key={section.id}
                type="button"
                className="group flex items-baseline gap-3 border-b py-2.5 text-left last:border-b-0"
                onClick={() =>
                  document
                    .getElementById(section.id)
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
              >
                <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold group-hover:text-primary">
                    {section.label}
                  </span>
                  <span className="block font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                    {section.meta}
                  </span>
                </span>
              </button>
            ))}
          </nav>
          <Text type="supporting" size="xs" className="mt-3 block">
            Cache backends are selected by environment variables. Status reflects the running
            gateway, not a saved preference.
          </Text>
        </RailSection>
        <RailSection eyebrow="Agents" title="Control-plane MCP">
          <DetailRow label="Endpoint" value="POST /admin/mcp" mono />
          <DetailRow label="Auth" value="Bearer fgs_…" mono />
          <DetailRow label="Protocol" value="MCP · JSON-RPC 2.0" />
          <Text type="supporting" size="xs" className="mt-2 block">
            Let an AI agent drive this gateway: list providers, routes and keys, read usage and
            recent requests, and mint scoped virtual keys. The session token from sign-in is the
            bearer credential, and every tool is still gated by the account's role.
          </Text>
        </RailSection>
        </>
      }
    >
      <div id="response-cache" className="scroll-mt-6">
        <SectionCard
          eyebrow="Performance"
          title="Response cache"
          description="Exact-match completions for deterministic requests. No provider call is made on a hit."
        >
          <CachePanel />
        </SectionCard>
      </div>
      <div id="semantic-cache" className="scroll-mt-6">
        <SectionCard
          eyebrow="Performance"
          title="Semantic cache"
          description="Embedding similarity matches served locally. Configure the threshold and embedding model."
        >
          <SemanticCachePanel />
        </SectionCard>
      </div>
      <div id="prompt-privacy" className="scroll-mt-6">
        <SectionCard
          eyebrow="Privacy"
          title="Prompt storage"
          description="Control what request logging is allowed to persist."
        >
          <RedactPromptsSetting />
        </SectionCard>
      </div>
    </SplitPage>
  );
}

function SectionCard({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="border-y bg-transparent">
      <PanelHeader eyebrow={eyebrow} title={title} description={description} />
      <div className="p-4">{children}</div>
    </section>
  );
}
