"use client";

import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button, SectionHeader, StatusIndicator } from "@krikbuzz/ui";

import { queryKeys } from "@/services/api/query-keys";
import { fetchSystemConnectivity } from "@/services/health.service";

export function ConnectivityPanel() {
  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: queryKeys.health.connectivity(),
    queryFn: ({ signal }) => fetchSystemConnectivity(signal),
    refetchInterval: 30_000,
  });

  const indicator = isPending ? (
    <StatusIndicator tone="neutral" label="Checking API" />
  ) : data?.state === "connected" ? (
    <StatusIndicator tone="positive" label="Connected" detail={`${data.latencyMs} ms`} />
  ) : data?.state === "degraded" ? (
    <StatusIndicator tone="warning" label="API Alive · Degraded" />
  ) : (
    <StatusIndicator tone="danger" label="Unavailable" />
  );

  return (
    <section aria-label="API connectivity" className="space-y-4">
      <SectionHeader
        title="API Connectivity"
        subtitle="Live verification against GET /api/health and GET /api/health/ready"
        accentRule
        action={
          <div className="flex flex-wrap items-center gap-2">
            {indicator}
            <Button
              variant="secondary"
              loading={isFetching && !isPending}
              loadingLabel="Checking…"
              onClick={() => {
                void refetch();
              }}
              aria-label="Recheck API connectivity"
              className="min-h-[44px] px-3 text-sm"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Recheck</span>
            </Button>
          </div>
        }
      />

      <p className="text-sm text-[var(--kb-secondary)]" role="status" aria-live="polite">
        {isPending
          ? "Sending live request to GET /api/health…"
          : (data?.message ?? "Connectivity state unknown.")}
      </p>

      <dl className="grid grid-cols-1 divide-y divide-[var(--kb-rule)] border-y border-[var(--kb-rule)] bg-[var(--kb-sheet)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-3">
          <dt className="kb-type-label text-[var(--kb-secondary)]">GET /api/health</dt>
          <dd className="mt-1 font-mono text-sm font-semibold text-[var(--kb-ink)]">
            {isPending ? "Checking…" : data?.livenessOk ? '{"status":"ok"}' : "Unreachable"}
          </dd>
        </div>

        <div className="px-4 py-3">
          <dt className="kb-type-label text-[var(--kb-secondary)]">GET /api/health/ready</dt>
          <dd className="mt-1 font-mono text-sm font-semibold text-[var(--kb-ink)]">
            {isPending
              ? "Checking…"
              : data?.readinessOk
                ? '{"status":"ready"}'
                : data?.livenessOk
                  ? "503 Not Ready"
                  : "Unreachable"}
          </dd>
        </div>

        <div className="px-4 py-3">
          <dt className="kb-type-label text-[var(--kb-secondary)]">Round-Trip</dt>
          <dd className="kb-tabular mt-1 font-mono text-sm font-semibold text-[var(--kb-ink)]">
            {isPending || !data ? "—" : `${data.latencyMs} ms`}
          </dd>
        </div>
      </dl>
    </section>
  );
}
