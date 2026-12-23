import { healthResponseSchema, readinessResponseSchema } from "@krikbuzz/contracts";
import { APP_PUBLIC_CONFIG } from "@/config/app";

export type ConnectivityState = "connected" | "degraded" | "unavailable";

export interface SystemConnectivitySnapshot {
  state: ConnectivityState;
  livenessOk: boolean;
  readinessOk: boolean;
  checkedAt: string;
  latencyMs: number;
  message: string;
}

export async function fetchSystemConnectivity(): Promise<SystemConnectivitySnapshot> {
  const startedAt = performance.now();
  const checkedAt = new Date().toISOString();

  let livenessOk = false;
  let readinessOk = false;

  try {
    const healthRes = await fetch(APP_PUBLIC_CONFIG.healthEndpoint, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (healthRes.ok) {
      const json: unknown = await healthRes.json();
      livenessOk = healthResponseSchema.safeParse(json).success;
    }
  } catch {
    livenessOk = false;
  }

  if (livenessOk) {
    try {
      const readyRes = await fetch(APP_PUBLIC_CONFIG.readinessEndpoint, {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (readyRes.ok) {
        const json: unknown = await readyRes.json();
        readinessOk = readinessResponseSchema.safeParse(json).success;
      }
    } catch {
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
      message: "API and core infrastructure dependencies are reachable.",
    };
  }

  if (livenessOk && !readinessOk) {
    return {
      state: "degraded",
      livenessOk,
      readinessOk,
      checkedAt,
      latencyMs,
      message: "API is alive, but PostgreSQL or Redis readiness check failed.",
    };
  }

  return {
    state: "unavailable",
    livenessOk,
    readinessOk,
    checkedAt,
    latencyMs,
    message: "Unable to reach GET /api/health. Start the API or Docker stack to verify.",
  };
}
