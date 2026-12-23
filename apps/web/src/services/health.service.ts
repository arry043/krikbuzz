import { apiClient } from "@/services/api/client";
import { ApiClientError } from "@/services/api/errors";

export type ConnectivityState = "connected" | "degraded" | "unavailable";

export interface SystemConnectivitySnapshot {
  state: ConnectivityState;
  livenessOk: boolean;
  readinessOk: boolean;
  checkedAt: string;
  latencyMs: number;
  message: string;
  requestId?: string;
}

export async function fetchSystemConnectivity(
  signal?: AbortSignal,
): Promise<SystemConnectivitySnapshot> {
  const startedAt = performance.now();
  const checkedAt = new Date().toISOString();

  let livenessOk = false;
  let readinessOk = false;
  let requestId: string | undefined;

  try {
    await apiClient.getHealth(signal);
    livenessOk = true;
  } catch (err) {
    if (err instanceof ApiClientError && err.kind === "aborted") {
      throw err;
    }
    livenessOk = false;
  }

  if (livenessOk) {
    try {
      await apiClient.getReadiness(signal);
      readinessOk = true;
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.kind === "aborted") throw err;
        requestId = err.requestId;
      }
      readinessOk = false;
    }
  }

  const latencyMs = Math.max(0, Math.round(performance.now() - startedAt));

  if (livenessOk && readinessOk) {
    return {
      state: "connected",
      livenessOk,
      readinessOk,
      checkedAt,
      latencyMs,
      requestId,
      message: "API and core infrastructure dependencies (PostgreSQL & Redis) are reachable.",
    };
  }

  if (livenessOk && !readinessOk) {
    return {
      state: "degraded",
      livenessOk,
      readinessOk,
      checkedAt,
      latencyMs,
      requestId,
      message: "API is alive, but PostgreSQL or Redis readiness check returned 503.",
    };
  }

  return {
    state: "unavailable",
    livenessOk,
    readinessOk,
    checkedAt,
    latencyMs,
    requestId,
    message: "Unable to reach GET /api/health. Start the API or Docker stack to verify.",
  };
}
