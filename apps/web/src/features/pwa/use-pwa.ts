"use client";

import { useCallback, useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export interface PwaState {
  supported: boolean;
  swRegistered: boolean;
  swVersion: string | null;
  updateAvailable: boolean;
  isStandalone: boolean;
  canInstallPrompt: boolean;
  installOutcome: "idle" | "accepted" | "dismissed" | "unsupported";
}

export function usePwa() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [state, setState] = useState<PwaState>({
    supported: false,
    swRegistered: false,
    swVersion: null,
    updateAvailable: false,
    isStandalone: false,
    canInstallPrompt: false,
    installOutcome: "idle",
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    const swSupported = "serviceWorker" in navigator;
    setState((prev) => ({
      ...prev,
      supported: swSupported,
      isStandalone: standalone,
    }));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setState((prev) => ({ ...prev, canInstallPrompt: true }));
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setState((prev) => ({
        ...prev,
        isStandalone: true,
        canInstallPrompt: false,
        installOutcome: "accepted",
      }));
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    if (swSupported) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((registration) => {
          setState((prev) => ({ ...prev, swRegistered: true, swVersion: "v1" }));
          if (registration.waiting) {
            setWaitingWorker(registration.waiting);
            setState((prev) => ({ ...prev, updateAvailable: true }));
          }
          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                setWaitingWorker(installing);
                setState((prev) => ({ ...prev, updateAvailable: true }));
              }
            });
          });
        })
        .catch(() => {
          setState((prev) => ({ ...prev, swRegistered: false }));
        });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) {
      setState((prev) => ({ ...prev, installOutcome: "unsupported" }));
      return false;
    }
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setState((prev) => ({
      ...prev,
      canInstallPrompt: false,
      installOutcome: choice.outcome,
    }));
    return choice.outcome === "accepted";
  }, [deferredPrompt]);

  const applyUpdate = useCallback(() => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    window.location.reload();
  }, [waitingWorker]);

  return {
    ...state,
    promptInstall,
    applyUpdate,
  };
}
