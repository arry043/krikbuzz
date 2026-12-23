"use client";

import { useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";

import { StatusBadge } from "@/components/ui/status-badge";
import { SurfacePanel } from "@/components/ui/surface-panel";
import { fetchSystemConnectivity } from "@/services/health.service";

export function ConnectivityPanel() {
  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: ["system-connectivity"],
    queryFn: fetchSystemConnectivity,
    refetchInterval: 30_000,
  });

  const renderBadge = () => {
    if (isPending) {
      return (
        <StatusBadge tone="info">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Checking API
        </StatusBadge>
      );
    }

    if (data?.state === "connected") {
      return (
        <StatusBadge tone="success">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Connected
        </StatusBadge>
      );
    }

    if (data?.state === "degraded") {
      return (
        <StatusBadge tone="warning">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          API Alive · Degraded
        </StatusBadge>
      );
    }

    return (
      <StatusBadge tone="danger">
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Unavailable
      </StatusBadge>
    );
  };

  return (
    <SurfacePanel className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Activity className="h-5 w-5 text-kb-secondary" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold tracking-tight text-kb-text">
            API Connectivity
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {renderBadge()}
          <button
            type="button"
            onClick={() => {
              void refetch();
            }}
            disabled={isFetching}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-kb-border bg-kb-surface-elevated px-3.5 text-sm font-medium text-kb-text transition-colors hover:border-kb-secondary disabled:opacity-60"
            aria-label="Recheck API connectivity"
          >
            <RefreshCw
              className={isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"}
              aria-hidden="true"
            />
            <span>Recheck</span>
          </button>
        </div>
      </div>

      <p className="text-sm text-kb-muted" role="status" aria-live="polite">
        {isPending
          ? "Sending live request to GET /api/health..."
          : (data?.message ?? "Connectivity state unknown.")}
      </p>

      <div className="grid grid-cols-1 gap-3 border-t border-kb-border pt-4 sm:grid-cols-3">
        <div className="rounded-lg bg-kb-canvas/60 px-3.5 py-2.5">
          <p className="text-xs font-medium uppercase tracking-wider text-kb-muted">
            GET /api/health
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-kb-text">
            {isPending ? "Checking..." : data?.livenessOk ? '{"status":"ok"}' : "Unreachable"}
          </p>
        </div>

        <div className="rounded-lg bg-kb-canvas/60 px-3.5 py-2.5">
          <p className="text-xs font-medium uppercase tracking-wider text-kb-muted">
            GET /api/health/ready
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-kb-text">
            {isPending
              ? "Checking..."
              : data?.readinessOk
                ? '{"status":"ready"}'
                : data?.livenessOk
                  ? "503 Not Ready"
                  : "Unreachable"}
          </p>
        </div>

        <div className="rounded-lg bg-kb-canvas/60 px-3.5 py-2.5">
          <p className="text-xs font-medium uppercase tracking-wider text-kb-muted">Round-Trip</p>
          <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-kb-text">
            {isPending || !data ? "—" : `${data.latencyMs} ms`}
          </p>
        </div>
      </div>
    </SurfacePanel>
  );
}
