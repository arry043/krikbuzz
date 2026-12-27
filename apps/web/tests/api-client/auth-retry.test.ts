import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refreshMock = vi.hoisted(() => vi.fn(async () => "fresh-token"));

vi.mock("@/features/auth/api/auth.api", () => ({
  performSingleFlightRefresh: refreshMock,
}));

import { adminApi } from "@/features/admin/admin.api";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { fetchPushStatus } from "@/features/notifications/notifications.api";

describe("authenticated fetch refresh-retry (rotated session)", () => {
  beforeEach(() => {
    refreshMock.mockClear();
    useAuthStore.setState({ status: "authenticated", accessToken: "stale-token" });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    useAuthStore.setState({ status: "guest", accessToken: null, user: null });
  });

  it.each([
    ["notifications", () => fetchPushStatus("demo")],
    ["admin", () => adminApi.getSystem()],
  ])("%s retries once with the refreshed token after a 401", async (_name, call) => {
    const seenAuth: Array<string | undefined> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        const headers = (init?.headers ?? {}) as Record<string, string>;
        seenAuth.push(headers.Authorization);
        if (headers.Authorization === "Bearer stale-token") {
          return new Response(JSON.stringify({ message: "Session has been revoked or expired." }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ configured: true, publicKey: null, subscriptions: [] }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      }),
    );

    await call();
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(seenAuth).toEqual(["Bearer stale-token", "Bearer fresh-token"]);
  });
});
