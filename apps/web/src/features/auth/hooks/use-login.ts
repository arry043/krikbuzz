"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { LoginRequest } from "@krikbuzz/contracts";
import { loginApi } from "../api/auth.api";
import { useAuthStore } from "../stores/auth.store";
import { broadcastAuthEvent, clearPrivateAuthCaches } from "../utilities/session";

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: LoginRequest) => loginApi(payload),
    onSuccess: (session) => {
      clearPrivateAuthCaches(queryClient);
      useAuthStore.getState().setAuthenticated(session.token, session.user);
      broadcastAuthEvent({ type: "session_updated" });
    },
  });
}
