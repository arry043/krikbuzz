import type {
  SubscribeNotificationRequest,
  SubscribeNotificationResponse,
} from "@krikbuzz/contracts";
import { useAuthStore } from "@/features/auth/stores/auth.store";

export interface PushPublicKeyResponse {
  configured: boolean;
  publicKey: string | null;
}

export interface SanitizedPushSubscriptionItem {
  subscriptionId: string;
  matchId: string;
  enabled: boolean;
  endpointHost: string;
  createdAt: string;
}

export interface PushStatusResponse {
  configured: boolean;
  publicKey: string | null;
  subscriptions: SanitizedPushSubscriptionItem[];
}

function getAuthHeaders(): Record<string, string> {
  const token = useAuthStore.getState().accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchPushPublicKey(signal?: AbortSignal): Promise<PushPublicKeyResponse> {
  const res = await fetch("/api/notifications/public-key", { signal, credentials: "include" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as PushPublicKeyResponse;
}

export async function fetchPushStatus(
  matchId?: string,
  signal?: AbortSignal,
): Promise<PushStatusResponse> {
  const qs = matchId ? `?matchId=${encodeURIComponent(matchId)}` : "";
  const res = await fetch(`/api/notifications/status${qs}`, {
    headers: getAuthHeaders(),
    signal,
    credentials: "include",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as PushStatusResponse;
}

export async function subscribePushNotifications(
  payload: SubscribeNotificationRequest,
): Promise<SubscribeNotificationResponse> {
  const res = await fetch("/api/notifications/subscribe", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
    credentials: "include",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as SubscribeNotificationResponse;
}

export async function unsubscribePushNotifications(subscriptionId: string): Promise<void> {
  const res = await fetch(
    `/api/notifications/subscriptions/${encodeURIComponent(subscriptionId)}`,
    {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    },
  );
  if (!res.ok && res.status !== 204) throw new Error(`HTTP ${res.status}`);
}
