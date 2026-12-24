"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { SignupRequest } from "@krikbuzz/contracts";
import { signupApi } from "../api/auth.api";
import { useAuthStore } from "../stores/auth.store";
import { broadcastAuthEvent, clearPrivateAuthCaches } from "../utilities/session";

export function useSignup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SignupRequest) => signupApi(payload),
    onSuccess: (session) => {
      clearPrivateAuthCaches(queryClient);
      useAuthStore.getState().setAuthenticated(session.token, session.user);
      broadcastAuthEvent({ type: "session_updated" });
    },
  });
}
