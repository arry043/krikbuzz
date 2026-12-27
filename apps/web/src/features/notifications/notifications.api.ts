import type {
  SubscribeNotificationRequest,
  SubscribeNotificationResponse,
} from "@krikbuzz/contracts";
import { performSingleFlightRefresh } from "@/features/auth/api/auth.api";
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

function getAuthHeaders(token: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// One refresh-and-retry on 401: a refresh in another tab rotates the
// session, so the pre-rotation token is revoked even though the user is
// still signed in. See chat.api.ts.
async function fetchWithAuthRetry(input: string, init: RequestInit = {}): Promise<Response> {
  const doFetch = (token: string | null) =>
    fetch(input, {
      ...init,
      headers: {
        ...(init.headers as Record<string, string> | undefined),
        ...getAuthHeaders(token),
      },
      credentials: "include",
    });
  const token = useAuthStore.getState().accessToken;
  let res = await doFetch(token);
  if (res.status === 401 && token) {
    const fresh = await performSingleFlightRefresh();
    if (fresh && fresh !== token) res = await doFetch(fresh);
  }
  return res;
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
  const res = await fetchWithAuthRetry(`/api/notifications/status${qs}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as PushStatusResponse;
}

export async function subscribePushNotifications(
  payload: SubscribeNotificationRequest,
): Promise<SubscribeNotificationResponse> {
  const res = await fetchWithAuthRetry("/api/notifications/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as SubscribeNotificationResponse;
}

export async function unsubscribePushNotifications(subscriptionId: string): Promise<void> {
  const res = await fetchWithAuthRetry(
    `/api/notifications/subscriptions/${encodeURIComponent(subscriptionId)}`,
    { method: "DELETE" },
  );
  if (!res.ok && res.status !== 204) throw new Error(`HTTP ${res.status}`);
}
