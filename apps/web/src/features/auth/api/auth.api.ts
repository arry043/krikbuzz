import {
  AuthMeResponseSchema,
  AuthSessionResponseSchema,
  UpdateProfileResponseSchema,
  type AuthMeResponse,
  type AuthSessionResponse,
  type LoginRequest,
  type SignupRequest,
  type UpdateProfileRequest,
  type UpdateProfileResponse,
} from "@krikbuzz/contracts";
import { createApiClient } from "@/services/api/client";
import { ApiClientError } from "@/services/api/errors";
import { useAuthStore } from "../stores/auth.store";

let inflightRefresh: Promise<string | null> | null = null;

const refreshOnlyClient = createApiClient({
  timeoutMs: 15000,
});

export async function performSingleFlightRefresh(): Promise<string | null> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  const runRefresh = async (): Promise<string | null> => {
    const store = useAuthStore.getState();
    const hadSession = store.status === "authenticated" || store.accessToken !== null;
    if (hadSession) {
      store.setRefreshing();
    }

    try {
      const session = await refreshOnlyClient.request<AuthSessionResponse>({
        method: "POST",
        path: "/api/auth/refresh",
        responseSchema: AuthSessionResponseSchema,
      });
      useAuthStore.getState().setAuthenticated(session.token, session.user);
      return session.token;
    } catch (error) {
      if (
        error instanceof ApiClientError &&
        (error.kind === "network" || error.kind === "timeout")
      ) {
        useAuthStore.getState().setUnavailable();
        return null;
      }
      if (hadSession) {
        useAuthStore.getState().setExpired();
      } else {
        useAuthStore.getState().setGuest();
      }
      return null;
    } finally {
      inflightRefresh = null;
    }
  };

  // Serialize refresh across tabs: two tabs refreshing with the same cookie
  // would otherwise race, and the loser's reuse revokes the whole session
  // family server-side, logging every tab out.
  inflightRefresh =
    typeof navigator !== "undefined" && "locks" in navigator
      ? (async () => navigator.locks.request("krikbuzz-auth-refresh", runRefresh))()
      : runRefresh();

  return inflightRefresh;
}

export const authApiClient = createApiClient({
  timeoutMs: 15000,
  getAccessToken: () => useAuthStore.getState().accessToken,
  onUnauthorizedRefresh: performSingleFlightRefresh,
});

export async function signupApi(payload: SignupRequest): Promise<AuthSessionResponse> {
  return authApiClient.request<AuthSessionResponse>({
    method: "POST",
    path: "/api/auth/signup",
    body: payload,
    responseSchema: AuthSessionResponseSchema,
  });
}

export async function loginApi(payload: LoginRequest): Promise<AuthSessionResponse> {
  return authApiClient.request<AuthSessionResponse>({
    method: "POST",
    path: "/api/auth/login",
    body: payload,
    responseSchema: AuthSessionResponseSchema,
  });
}

export async function refreshApi(): Promise<AuthSessionResponse> {
  return refreshOnlyClient.request<AuthSessionResponse>({
    method: "POST",
    path: "/api/auth/refresh",
    responseSchema: AuthSessionResponseSchema,
  });
}

export async function logoutApi(): Promise<void> {
  return authApiClient.request<void>({
    method: "POST",
    path: "/api/auth/logout",
    expectNoContent: true,
  });
}

export async function getMeApi(): Promise<AuthMeResponse> {
  return authApiClient.request<AuthMeResponse>({
    method: "GET",
    path: "/api/auth/me",
    includeAuth: true,
    responseSchema: AuthMeResponseSchema,
  });
}

export async function updateProfileApi(
  payload: UpdateProfileRequest,
): Promise<UpdateProfileResponse> {
  return authApiClient.request<UpdateProfileResponse>({
    method: "PATCH",
    path: "/api/auth/profile",
    body: payload,
    includeAuth: true,
    responseSchema: UpdateProfileResponseSchema,
  });
}
