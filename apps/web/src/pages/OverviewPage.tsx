import { useState } from "react";

import { Button } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';
import { ErrorBanner } from "@/components/common/ErrorBanner";
import { Icon } from '@/components/ui/kit';
import { ArrowPathIcon } from "@heroicons/react/24/outline";

import { api } from "@/api/client";
import type { OverviewWindow } from "@/api/types";
import { queryKeys } from "@/api/queryKeys";
import { usePageAction } from "@/components/common/use-page-action";
import { usePageDetail } from "@/components/common/use-page-detail";
import { GatewaySetup } from "@/components/overview/GatewaySetup";
import { LatencyCharts } from "@/components/overview/LatencyCharts";
import { OverviewSummary } from "@/components/overview/OverviewSummary";
import { ProviderHealthTable } from "@/components/overview/ProviderHealthTable";
import { UsageCharts } from "@/components/overview/UsageCharts";
import { WindowPicker } from "@/components/overview/WindowPicker";
import { useQuery } from "@tanstack/react-query";

const WINDOW_LABEL: Record<OverviewWindow, string> = {
  "1h": "Last hour",
  "24h": "Last 24 hours",
  "7d": "Last 7 days",
};

export function OverviewPage() {
  const [window, setWindow] = useState<OverviewWindow>("24h");
  const overviewState = useQuery({
    queryKey: queryKeys.overview(window),
    queryFn: () => api.getOverview(window),
  });
  const { data, isLoading } = overviewState;

  usePageDetail(() => `${WINDOW_LABEL[window]} · all providers`, [window]);

  usePageAction(
    () => (
      <>
        <WindowPicker value={window} onChange={setWindow} />
        <Button
          label="Refresh"
          variant="secondary"
          size="sm"
          icon={<Icon icon={ArrowPathIcon} />}
          isLoading={isLoading}
          onClick={() => void overviewState.refetch()}
        />
      </>
    ),
    [window, isLoading, overviewState.refetch],
  );

  const isFreshInstall =
    data !== undefined && data.kpis.total_requests === 0 && !isLoading;

  return (
    <VStack gap={6}>
      <ErrorBanner message={overviewState.error?.message ?? null} />
      {isFreshInstall ? <GatewaySetup /> : null}
      <OverviewSummary kpis={data?.kpis ?? null} buckets={data?.timeseries ?? []} />
      <UsageCharts buckets={data?.timeseries ?? []} isLoading={isLoading} />
      <LatencyCharts kpis={data?.kpis ?? null} isLoading={isLoading} />
      <ProviderHealthTable providers={data?.providers_health ?? []} />
    </VStack>
  );
}
