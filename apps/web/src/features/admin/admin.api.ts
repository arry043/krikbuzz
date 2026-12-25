import { useAuthStore } from "@/features/auth/stores/auth.store";

function authHeaders(): Record<string, string> {
  const token = useAuthStore.getState().accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function adminFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...authHeaders(),
      ...(init?.headers ?? {}),
    },
    credentials: "include",
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      json && typeof json === "object" && "message" in json && typeof json.message === "string"
        ? json.message
        : `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return json as T;
}

export interface AdminSystemDiagnostics {
  instanceId: string;
  nodeEnv: string;
  uptimeSeconds: number;
  measuredAt: string;
  dependencies: {
    postgres: { ok: boolean; latencyMs: number };
    redis: { ok: boolean; latencyMs: number | null };
    aiProviderConfigured: boolean;
    vapidConfigured: boolean;
  };
  outbox: {
    realtimePending: number;
    aiPending: number;
    pushPending: number;
  };
  push: {
    activeSubscriptions: number;
    disabledSubscriptions: number;
    deliveriesByStatus: Record<string, number>;
  };
}

export interface AdminMatchInspection {
  matchId: string;
  title: string;
  status: string;
  cycleId: number;
  lastSeq: number;
  nextDueAt: string;
  window: unknown;
  pendingOutboxCount: number;
  recentDeliveries: Array<{
    seq: number;
    innings: number;
    over: number;
    deliveryInOver: number;
    runs: number;
    extraType: string | null;
    isLegal: boolean;
    isWicket: boolean;
    occurredAt: string;
  }>;
}

export interface AdminAccountItem {
  id: string;
  name: string;
  email: string;
  role: string;
  restrictedUntil: string | null;
  createdAt: string;
  predictionCount: number;
  chatCount: number;
}

export interface AdminReportItem {
  id: string;
  matchId: string;
  decision: string;
  category: string;
  requestId: string;
  createdAt: string;
  reportedUser: {
    id: string;
    name: string;
    email: string;
    restrictedUntil: string | null;
  };
  message: {
    id: string;
    text: string;
    removedAt: string | null;
  } | null;
}

export interface AdminAuditLogItem {
  id: string;
  action: string;
  target: string;
  requestId: string;
  detail: unknown;
  actorName: string;
  actorEmail: string;
  createdAt: string;
}

export const adminApi = {
  getSystem: () => adminFetch<AdminSystemDiagnostics>("/api/admin/system"),
  getMatch: (matchId = "demo") =>
    adminFetch<AdminMatchInspection>(`/api/admin/matches/${encodeURIComponent(matchId)}`),
  getUsers: (q?: string) =>
    adminFetch<AdminAccountItem[]>(`/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  restrictUser: (userId: string, durationMinutes: number | null, reason: string) =>
    adminFetch(`/api/admin/users/${encodeURIComponent(userId)}/restriction`, {
      method: "POST",
      body: JSON.stringify({ durationMinutes, reason }),
    }),
  getReports: (status?: string) =>
    adminFetch<AdminReportItem[]>(
      `/api/admin/reports${status ? `?status=${encodeURIComponent(status)}` : ""}`,
    ),
  resolveReport: (
    reportId: string,
    action: "resolve" | "dismiss" | "remove_message",
    reason: string,
  ) =>
    adminFetch(`/api/admin/reports/${encodeURIComponent(reportId)}`, {
      method: "PATCH",
      body: JSON.stringify({ action, reason }),
    }),
  stepSimulator: (payload: {
    matchId: string;
    commandId: string;
    expectedCycleId?: number;
    expectedSeq?: number;
    reason: string;
  }) =>
    adminFetch<{
      status: string;
      idempotentReplay: boolean;
      detail: { previousSeq: number; resultingSeq: number };
    }>("/api/admin/simulator/step", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getAuditLogs: () => adminFetch<AdminAuditLogItem[]>("/api/admin/audit-logs"),
};
