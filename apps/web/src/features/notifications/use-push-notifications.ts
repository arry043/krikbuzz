"use client";

import { useCallback, useEffect, useState } from "react";
import {
  fetchPushPublicKey,
  fetchPushStatus,
  subscribePushNotifications,
  unsubscribePushNotifications,
  type SanitizedPushSubscriptionItem,
} from "./notifications.api";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface PushCapabilityState {
  supported: boolean;
  secureContext: boolean;
  permission: NotificationPermission | "unsupported";
  vapidConfigured: boolean;
  publicKey: string | null;
  browserSubscribed: boolean;
  backendSubscriptions: SanitizedPushSubscriptionItem[];
  busy: boolean;
  error: string | null;
}

export function usePushNotifications(matchId = "demo", isAuthenticated = false) {
  const [state, setState] = useState<PushCapabilityState>({
    supported: false,
    secureContext: false,
    permission: "unsupported",
    vapidConfigured: false,
    publicKey: null,
    browserSubscribed: false,
    backendSubscriptions: [],
    busy: false,
    error: null,
  });

  const refresh = useCallback(async () => {
    if (typeof window === "undefined") return;
    const supported =
      "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
    const secureContext = window.isSecureContext;
    const permission: NotificationPermission | "unsupported" =
      "Notification" in window ? Notification.permission : "unsupported";

    let browserSubscribed = false;
    if (supported) {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        browserSubscribed = Boolean(sub);
      } catch {
        browserSubscribed = false;
      }
    }

    try {
      if (isAuthenticated) {
        const status = await fetchPushStatus(matchId);
        setState((prev) => ({
          ...prev,
          supported,
          secureContext,
          permission,
          vapidConfigured: status.configured,
          publicKey: status.publicKey,
          browserSubscribed,
          backendSubscriptions: status.subscriptions,
        }));
      } else {
        const pub = await fetchPushPublicKey();
        setState((prev) => ({
          ...prev,
          supported,
          secureContext,
          permission,
          vapidConfigured: pub.configured,
          publicKey: pub.publicKey,
          browserSubscribed,
          backendSubscriptions: [],
        }));
      }
    } catch {
      setState((prev) => ({
        ...prev,
        supported,
        secureContext,
        permission,
        browserSubscribed,
      }));
    }
  }, [isAuthenticated, matchId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const enableAlerts = useCallback(async () => {
    if (typeof window === "undefined") return false;
    if (
      !("Notification" in window) ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      setState((prev) => ({
        ...prev,
        error: "Background wicket alerts are unavailable on this browser.",
      }));
      return false;
    }

    setState((prev) => ({ ...prev, busy: true, error: null }));
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState((prev) => ({
          ...prev,
          busy: false,
          permission,
          error:
            permission === "denied"
              ? "Notifications are blocked by your browser. You can change this in browser settings."
              : "Notification permission was dismissed.",
        }));
        return false;
      }

      const keyInfo = state.publicKey
        ? { configured: state.vapidConfigured, publicKey: state.publicKey }
        : await fetchPushPublicKey();
      if (!keyInfo.configured || !keyInfo.publicKey) {
        setState((prev) => ({
          ...prev,
          busy: false,
          permission,
          vapidConfigured: false,
          error: "Push notifications are not configured with VAPID keys on this server.",
        }));
        return false;
      }

      const reg = await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyInfo.publicKey),
        });
      }

      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error("Browser returned an incomplete push subscription.");
      }

      await subscribePushNotifications({
        matchId,
        subscription: {
          endpoint: json.endpoint,
          keys: {
            p256dh: json.keys.p256dh,
            auth: json.keys.auth,
          },
        },
      });

      await refresh();
      setState((prev) => ({ ...prev, busy: false }));
      return true;
    } catch (err) {
      setState((prev) => ({
        ...prev,
        busy: false,
        error: err instanceof Error ? err.message : "Failed to enable wicket alerts.",
      }));
      return false;
    }
  }, [matchId, refresh, state.publicKey, state.vapidConfigured]);

  const disableAlerts = useCallback(async () => {
    setState((prev) => ({ ...prev, busy: true, error: null }));
    try {
      const activeSubs = state.backendSubscriptions.filter((s) => s.enabled);
      for (const sub of activeSubs) {
        await unsubscribePushNotifications(sub.subscriptionId);
      }
      if (typeof window !== "undefined" && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready.catch(() => null);
        const browserSub = await reg?.pushManager?.getSubscription().catch(() => null);
        if (browserSub) {
          await browserSub.unsubscribe().catch(() => false);
        }
      }
      await refresh();
      setState((prev) => ({ ...prev, busy: false }));
      return true;
    } catch (err) {
      setState((prev) => ({
        ...prev,
        busy: false,
        error: err instanceof Error ? err.message : "Failed to disable wicket alerts.",
      }));
      return false;
    }
  }, [refresh, state.backendSubscriptions]);

  const activeBackendCount = state.backendSubscriptions.filter((s) => s.enabled).length;
  const isFullyActive =
    state.permission === "granted" &&
    state.vapidConfigured &&
    state.browserSubscribed &&
    activeBackendCount > 0;

  return {
    ...state,
    activeBackendCount,
    isFullyActive,
    refresh,
    enableAlerts,
    disableAlerts,
  };
}
