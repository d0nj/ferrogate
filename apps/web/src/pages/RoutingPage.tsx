import { useState } from "react";

import { Badge } from '@/components/ui/kit';
import { Button } from '@/components/ui/kit';
import { Icon } from '@/components/ui/kit';
import { Section } from '@/components/ui/kit';
import { Tab, TabList } from '@/components/ui/kit';
import { Text } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';
import { PlusIcon } from "@heroicons/react/24/outline";

import { api } from "@/api/client";
import { RoutingPolicyPanel } from "@/components/routing/RoutingPolicyPanel";
import type { ProviderDto, Route } from "@/api/types";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { ErrorBanner } from "@/components/common/ErrorBanner";
import { PanelHeader } from "@/components/common/PanelHeader";
import { DetailRow, RailSection, SplitPage } from "@/components/common/PageLayout";
import { StatStrip } from "@/components/common/StatStrip";
import { useToast } from '@/components/ui/kit';
import { usePageAction } from "@/components/common/use-page-action";
import { ProviderDialog } from "@/components/routing/ProviderDialog";
import { ProvidersTable } from "@/components/routing/ProvidersPanel";
import { RouteDialog } from "@/components/routing/RouteDialog";
import { RouteEditor } from "@/components/routing/RouteEditor";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";

type RoutingTab = "providers" | "routes" | "policy";

export function RoutingPage() {
  const showToast = useToast();
  const queryClient = useQueryClient();
  const { ask, dialog } = useConfirmDialog();
  const [tab, setTab] = useState<RoutingTab>("providers");
  const providersState = useQuery({
    queryKey: queryKeys.providers,
    queryFn: api.listProviders,
  });
  const routesState = useQuery({
    queryKey: queryKeys.routes,
    queryFn: api.listRoutes,
  });
  const policyState = useQuery({
    queryKey: [...queryKeys.routing, "policy"],
    queryFn: api.getRoutingPolicy,
  });
  const [actionError, setActionError] = useState<string | null>(null);

  const [providerDialog, setProviderDialog] = useState<{
    isOpen: boolean;
    provider: ProviderDto | null;
  }>({ isOpen: false, provider: null });
  const [routeDialog, setRouteDialog] = useState<{
    isOpen: boolean;
    route: Route | null;
  }>({
    isOpen: false,
    route: null,
  });

  const providers = providersState.data ?? [];
  const routes = routesState.data ?? [];
  const aliases = routes.map((route) => route.alias);

  function reloadAll() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.providers });
    void queryClient.invalidateQueries({ queryKey: queryKeys.routes });
  }

  async function deleteProviderNow(provider: ProviderDto) {
    setActionError(null);
    try {
      await api.deleteProvider(provider.id);
      reloadAll();
      showToast({ body: "Provider deleted", uniqueID: `delete-provider-${provider.id}` });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  function deleteProvider(provider: ProviderDto) {
    ask({
      title: `Delete ${provider.name}?`,
      description:
        "Its route targets and provider keys are removed with it. This cannot be undone.",
      actionLabel: "Delete provider",
      onConfirm: () => deleteProviderNow(provider),
    });
  }

  async function deleteRouteNow(route: Route) {
    setActionError(null);
    try {
      await api.deleteRoute(route.alias);
      reloadAll();
      showToast({ body: "Route deleted", uniqueID: `delete-route-${route.alias}` });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  function deleteRoute(route: Route) {
    ask({
      title: `Delete route ${route.alias}?`,
      description: "Requests for this alias stop resolving. This cannot be undone.",
      actionLabel: "Delete route",
      onConfirm: () => deleteRouteNow(route),
    });
  }

  usePageAction(
    () =>
      // The policy tab edits in place, so it has no create action.
      tab === "policy" ? null : (
        <Button
          label={tab === "providers" ? "Add provider" : "Add route"}
          variant="primary"
          icon={<Icon icon={PlusIcon} />}
          onClick={() =>
            tab === "providers"
              ? setProviderDialog({ isOpen: true, provider: null })
              : setRouteDialog({ isOpen: true, route: null })
          }
        />
      ),
    [tab],
  )

  const policy = policyState.data
  const activeProviders = providers.filter((provider) => provider.is_active).length
  const models = new Set(providers.flatMap((provider) => provider.models)).size
  const strategyDescriptions: Record<string, string> = {
    weighted: "Weighted random: a higher weight tends to come first.",
    latency: "Lowest smoothed latency first; unmeasured providers are probed first.",
    cost: "Cheapest known unit cost first; unpriced models sort last.",
    priority: "Declared order, ignoring weight and latency.",
  }

  return (
    <VStack gap={4}>
      {dialog}
      <StatStrip
        stats={[
          { label: 'Providers', value: String(providers.length) },
          { label: 'Active', value: String(activeProviders) },
          { label: 'Models exposed', value: String(models) },
          { label: 'Aliases', value: String(routes.length) },
        ]}
      />
      <TabList
        value={tab}
        onChange={(value) => setTab(value as RoutingTab)}
        hasDivider
      >
        <Tab
          value="providers"
          label="Providers"
          endContent={<Badge variant="neutral" label={`${providers.length}`} />}
        />
        <Tab
          value="routes"
          label="Alias Routing"
          endContent={<Badge variant="neutral" label={`${routes.length}`} />}
        />
        <Tab value="policy" label="Policy" />
      </TabList>

      <ErrorBanner
        message={
          providersState.error?.message ??
          routesState.error?.message ??
          actionError
        }
      />

      {tab === "policy" ? (
        <SplitPage
          rail={
            <>
              <RailSection eyebrow="Selection" title="Tier strategies">
                <VStack gap={3}>
                  {Object.entries(strategyDescriptions).map(([name, description]) => (
                    <VStack key={name} gap={0.5}>
                      <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em]">
                        {name}
                      </span>
                      <span className="text-[11px] leading-relaxed text-muted-foreground">
                        {description}
                      </span>
                    </VStack>
                  ))}
                </VStack>
              </RailSection>
              <RailSection eyebrow="Runtime" title="Current defaults">
                <DetailRow label="Strategy" value={policy?.strategy ?? '—'} />
                <DetailRow label="Max attempts" value={String(policy?.max_attempts ?? '—')} />
                <DetailRow label="Cooldown" value={policy ? `${policy.cooldown_seconds}s` : '—'} />
                <DetailRow label="Cache TTL" value={policy ? `${policy.cache_ttl_seconds}s` : '—'} />
              </RailSection>
            </>
          }
        >
          <RoutingPolicyPanel />
        </SplitPage>
      ) : tab === "providers" ? (
        <SplitPage
          rail={
            <>
              <RailSection eyebrow="Policy" title="Resolution">
                <DetailRow label="Strategy" value={policy?.strategy ?? '—'} />
                <DetailRow
                  label="Max attempts"
                  value={String(policy?.max_attempts ?? '—')}
                />
                <DetailRow
                  label="Failure threshold"
                  value={String(policy?.failure_threshold ?? '—')}
                />
                <DetailRow
                  label="Circuit cooldown"
                  value={policy ? `${policy.cooldown_seconds}s` : '—'}
                />
                <DetailRow
                  label="Route cache"
                  value={policy ? `${policy.cache_ttl_seconds}s` : '—'}
                />
              </RailSection>
              <RailSection eyebrow="Explain" title="How a request routes">
                <Text type="supporting" size="xs">
                  An alias resolves to weighted targets, ordered by the active strategy. Open
                  circuits are skipped and retried after the cooldown.
                </Text>
              </RailSection>
            </>
          }
        >
          <Section padding={0}>
            <PanelHeader
              eyebrow="Upstreams"
              title="Providers"
              description="Credentials, dialects, models and timeouts for every upstream the gateway can call."
            />
            <ProvidersTable
              providers={providers}
              onEdit={(provider) =>
                setProviderDialog({ isOpen: true, provider })
              }
              onDelete={deleteProvider}
            />
          </Section>
        </SplitPage>
      ) : (
        <SplitPage
          rail={
            <RailSection eyebrow="Order" title="Attempt chain">
              <Text type="supporting" size="xs">
                Each alias lists its targets in attempt order. Fallbacks are tried when every
                target in the tier fails, and the response reports the full trace.
              </Text>
            </RailSection>
          }
        >
          <Section padding={0}>
            <PanelHeader
              eyebrow="Aliases"
              title="Routing rules"
              description="Map a client-facing model name to weighted upstream targets."
            />
            <RouteEditor
              routes={routes}
              onAdd={() => setRouteDialog({ isOpen: true, route: null })}
              onEdit={(route) => setRouteDialog({ isOpen: true, route })}
              onDelete={deleteRoute}
            />
          </Section>
        </SplitPage>
      )}

      {providerDialog.isOpen ? (
        <ProviderDialog
          key={providerDialog.provider?.id ?? "new-provider"}
          isOpen
          provider={providerDialog.provider}
          onOpenChange={(isOpen) => {
            if (!isOpen) setProviderDialog({ isOpen: false, provider: null });
          }}
          onSaved={() => {
            setProviderDialog({ isOpen: false, provider: null });
            reloadAll();
          }}
        />
      ) : null}

      {routeDialog.isOpen ? (
        <RouteDialog
          key={routeDialog.route?.alias ?? "new-route"}
          isOpen
          route={routeDialog.route}
          providers={providers}
          aliases={aliases}
          globalStrategy={policyState.data?.strategy ?? null}
          onOpenChange={(isOpen) => {
            if (!isOpen) setRouteDialog({ isOpen: false, route: null });
          }}
          onSaved={() => {
            setRouteDialog({ isOpen: false, route: null });
            reloadAll();
          }}
        />
      ) : null}
    </VStack>
  );
}
