"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { logoutApi } from "../api/auth.api";
import { useAuthStore } from "../stores/auth.store";
import { broadcastAuthEvent, clearPrivateAuthCaches } from "../utilities/session";

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => logoutApi(),
    onSettled: () => {
      useAuthStore.getState().clear();
      clearPrivateAuthCaches(queryClient);
      broadcastAuthEvent({ type: "logout" });
    },
  });
}
