import { create } from "zustand";
import type { AuthenticatedUser } from "@krikbuzz/contracts";

export type AuthStatus =
  "initializing" | "guest" | "authenticated" | "refreshing" | "expired" | "unavailable";

export interface AuthStoreState {
  status: AuthStatus;
  accessToken: string | null;
  user: AuthenticatedUser | null;
  setAuthenticated: (token: string, user: AuthenticatedUser) => void;
  setGuest: () => void;
  setRefreshing: () => void;
  setExpired: () => void;
  setUnavailable: () => void;
  updateUser: (user: AuthenticatedUser) => void;
  clear: () => void;
}

/**
 * In-memory authentication store ONLY.
 * Access tokens and refresh tokens are NEVER persisted to localStorage,
 * sessionStorage, IndexedDB, or URL query parameters.
 */
export const useAuthStore = create<AuthStoreState>((set) => ({
  status: "initializing",
  accessToken: null,
  user: null,
  setAuthenticated: (token, user) =>
    set({
      status: "authenticated",
      accessToken: token,
      user,
    }),
  setGuest: () =>
    set({
      status: "guest",
      accessToken: null,
      user: null,
    }),
  setRefreshing: () =>
    set((state) => ({
      ...state,
      status: "refreshing",
    })),
  setExpired: () =>
    set({
      status: "expired",
      accessToken: null,
      user: null,
    }),
  setUnavailable: () =>
    set((state) => ({
      ...state,
      status: "unavailable",
    })),
  updateUser: (user) =>
    set((state) => ({
      ...state,
      user,
    })),
  clear: () =>
    set({
      status: "guest",
      accessToken: null,
      user: null,
    }),
}));
