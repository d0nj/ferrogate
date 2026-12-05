import { useState } from "react";

import { Badge } from '@/components/ui/kit';
import { Button } from '@/components/ui/kit';
import { HStack } from '@/components/ui/kit';
import { Icon } from '@/components/ui/kit';
import { Text } from '@/components/ui/kit';
import { VStack } from '@/components/ui/kit';
import { ArrowPathIcon, TrashIcon } from "@heroicons/react/24/outline";

import { api } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import { ErrorBanner } from "@/components/common/ErrorBanner";
import { DetailRow } from "@/components/common/PageLayout";
import { formatNumber } from "@/utils/format";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export function CachePanel() {
  const queryClient = useQueryClient();
  const cacheState = useQuery({
    queryKey: queryKeys.cacheStats,
    queryFn: api.getCacheStats,
  });
  const { data, isLoading } = cacheState;
  const error = cacheState.error?.message ?? null;
  const [actionError, setActionError] = useState<string | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [clearedAt, setClearedAt] = useState<string | null>(null);

  async function clearCache() {
    setActionError(null);
    setClearedAt(null);
    setIsClearing(true);
    try {
      await api.clearCache();
      setClearedAt(new Date().toLocaleTimeString());
      void queryClient.invalidateQueries({ queryKey: queryKeys.cacheStats });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsClearing(false);
    }
  }

  const stats = data;

  return (
    <VStack gap={3}>
      <HStack hAlign="end" gap={2}>
        <Button
          label="Refresh"
          variant="ghost"
          size="sm"
          icon={<Icon icon={ArrowPathIcon} />}
          onClick={() => void cacheState.refetch()}
          isLoading={isLoading}
        />
        <Button
          label="Clear cache"
          variant="secondary"
          size="sm"
          icon={<Icon icon={TrashIcon} />}
          onClick={clearCache}
          isLoading={isClearing}
        />
      </HStack>
      <ErrorBanner message={error ?? actionError} />
      <div>
        <DetailRow
          label="Cached entries"
          value={stats ? formatNumber(stats.entries) : "—"}
          mono
        />
        <DetailRow
          label="Hits"
          value={stats ? formatNumber(stats.hits) : "—"}
          mono
        />
        <DetailRow
          label="Misses"
          value={stats ? formatNumber(stats.misses) : "—"}
          mono
        />
        <DetailRow
          label="Redis"
          value={
            <Badge
              variant={
                !stats
                  ? "neutral"
                  : !stats.redis_configured
                    ? "neutral"
                    : stats.redis_connected
                      ? "success"
                      : "warning"
              }
              label={
                !stats
                  ? "—"
                  : !stats.redis_configured
                    ? "disabled"
                    : stats.redis_connected
                      ? "connected"
                      : "unreachable"
              }
            />
          }
        />
      </div>
      <Text type="supporting" size="xs">
        Deterministic completions are served from memory
        {stats?.redis_connected
          ? " with Redis persistence"
          : stats?.redis_configured
            ? ", with Redis configured but not connected"
            : ", with Redis disabled because REDIS_URL is not set"}.
        {clearedAt ? ` Last cleared at ${clearedAt}.` : ""}
      </Text>
    </VStack>
  );
}
