import type { QueryClient } from "@tanstack/react-query";
import { performSingleFlightRefresh } from "../api/auth.api";
import { useAuthStore } from "../stores/auth.store";

const AUTH_BROADCAST_CHANNEL = "krikbuzz-auth-sync";
const SESSION_HINT_COOKIE = "kb_has_session=1";

function hasSessionHintCookie(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.cookie.split(";").some((entry) => entry.trim() === SESSION_HINT_COOKIE);
}

export type AuthSyncEvent = { type: "logout" } | { type: "session_updated" };

export function broadcastAuthEvent(event: AuthSyncEvent): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return;
  }
  try {
    const channel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
    channel.postMessage(event);
    channel.close();
  } catch {
    // Ignore BroadcastChannel errors in restricted contexts
  }
}

export function subscribeAuthEvents(onEvent: (event: AuthSyncEvent) => void): () => void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return () => {};
  }
  try {
    const channel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
    const handler = (msg: MessageEvent<AuthSyncEvent>) => {
      if (msg.data && typeof msg.data.type === "string") {
        onEvent(msg.data);
      }
    };
    channel.addEventListener("message", handler);
    return () => {
      channel.removeEventListener("message", handler);
      channel.close();
    };
  } catch {
    return () => {};
  }
}

export function clearPrivateAuthCaches(queryClient: QueryClient): void {
  queryClient.removeQueries({
    predicate: (query) => {
      const root = query.queryKey[0];
      return root === "auth" || (root === "matches" && query.queryKey.includes("predictions"));
    },
  });
}

export async function restoreSessionOnBoot(): Promise<void> {
  const currentStatus = useAuthStore.getState().status;
  if (currentStatus === "authenticated") {
    return;
  }
  if (!hasSessionHintCookie()) {
    useAuthStore.getState().setGuest();
    return;
  }
  await performSingleFlightRefresh();
}
