"use client";

import { useAuthStore } from "../stores/auth.store";

export function useAuth() {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  return {
    status,
    user,
    accessToken,
    isInitializing: status === "initializing",
    isAuthenticated: status === "authenticated" && user !== null,
    isGuest: status === "guest",
    isExpired: status === "expired",
    isUnavailable: status === "unavailable",
    isAdmin: status === "authenticated" && user?.role === "admin",
  };
}
