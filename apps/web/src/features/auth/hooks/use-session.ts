"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../stores/auth.store";
import {
  clearPrivateAuthCaches,
  restoreSessionOnBoot,
  subscribeAuthEvents,
} from "../utilities/session";

export function useSessionBootstrap(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    void restoreSessionOnBoot();

    const unsubscribe = subscribeAuthEvents((event) => {
      if (event.type === "logout") {
        useAuthStore.getState().clear();
        clearPrivateAuthCaches(queryClient);
      } else if (event.type === "session_updated") {
        void restoreSessionOnBoot();
      }
    });

    return unsubscribe;
  }, [queryClient]);
}
