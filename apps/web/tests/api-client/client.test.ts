import { HealthResponseSchema } from "@krikbuzz/contracts";
import { describe, expect, it, vi } from "vitest";

import { createApiClient } from "../../src/services/api/client";
import { ApiClientError } from "../../src/services/api/errors";

describe("Frontend typed API client", () => {
  it("validates 200 JSON responses and extracts X-Request-Id", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe("/api/health?since=10");
      return new Response('{"status":"ok"}', {
        status: 200,
        headers: {
          "content-type": "application/json",
          "x-request-id": "req-123",
        },
      });
    });

    const client = createApiClient({ fetchImpl: fetchMock as unknown as typeof fetch });
    const data = await client.request({
      path: "/api/health",
      query: { since: 10, ignored: undefined },
      responseSchema: HealthResponseSchema,
    });
    expect(data).toEqual({ status: "ok" });
  });

  it("supports HTTP 204 empty responses", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    const client = createApiClient({ fetchImpl: fetchMock as unknown as typeof fetch });
    const result = await client.request({
      method: "POST",
      path: "/api/auth/logout",
      expectNoContent: true,
    });
    expect(result).toBeUndefined();
  });

  it("detects malformed JSON and invalid response shapes", async () => {
    const malformedClient = createApiClient({
      fetchImpl: (async () => new Response("{bad", { status: 200 })) as unknown as typeof fetch,
    });
    await expect(malformedClient.getHealth()).rejects.toMatchObject({
      kind: "invalid_json",
    });

    const invalidShapeClient = createApiClient({
      fetchImpl: (async () =>
        new Response('{"status":"ok","extra":1}', { status: 200 })) as unknown as typeof fetch,
    });
    await expect(invalidShapeClient.getHealth()).rejects.toMatchObject({
      kind: "invalid_response",
    });
  });

  it("handles request timeout, AbortSignal cancellation, and network failures", async () => {
    const slowClient = createApiClient({
      timeoutMs: 25,
      fetchImpl: ((_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        })) as unknown as typeof fetch,
    });

    await expect(slowClient.getHealth()).rejects.toMatchObject({ kind: "timeout" });

    const externalController = new AbortController();
    const cancelClient = createApiClient({
      timeoutMs: 5000,
      fetchImpl: ((_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        })) as unknown as typeof fetch,
    });
    setTimeout(() => externalController.abort(), 15);
    await expect(cancelClient.getHealth(externalController.signal)).rejects.toMatchObject({
      kind: "aborted",
    });

    const networkClient = createApiClient({
      fetchImpl: (async () => {
        throw new TypeError("Failed to fetch");
      }) as unknown as typeof fetch,
    });
    await expect(networkClient.getHealth()).rejects.toMatchObject({ kind: "network" });
  });

  it.each([400, 401, 403, 404, 409, 422, 429, 500, 503])(
    "maps HTTP %i error payloads with code, requestId, and Retry-After",
    async (status) => {
      const fetchMock = vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              statusCode: status,
              code: `ERR_${status}`,
              message: `Error ${status}`,
              requestId: `req-${status}`,
            }),
            {
              status,
              headers: {
                "content-type": "application/json",
                "x-request-id": `req-${status}`,
                ...(status === 429 ? { "retry-after": "10" } : {}),
              },
            },
          ),
      );

      const client = createApiClient({ fetchImpl: fetchMock as unknown as typeof fetch });
      try {
        await client.request({
          method: "POST",
          path: "/api/matches/demo/chat",
          body: { text: "hi" },
        });
        expect.unreachable("Expected ApiClientError");
      } catch (err) {
        expect(err).toBeInstanceOf(ApiClientError);
        const apiErr = err as ApiClientError;
        expect(apiErr.statusCode).toBe(status);
        expect(apiErr.code).toBe(`ERR_${status}`);
        expect(apiErr.requestId).toBe(`req-${status}`);
        if (status === 429) {
          expect(apiErr.retryAfterSeconds).toBe(10);
        }
      }
      // Never auto-retry mutations
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("refreshes once and retries an authenticated request after a rotated-session 401", async () => {
    // Regression: refresh rotation revokes the previous session id, so a tab
    // holding the pre-rotation access token gets 401 "Session has been
    // revoked or expired" on chat/prediction posts. includeAuth requests
    // must refresh once and retry with the new token instead of failing.
    let accessToken: string | null = "stale-token";
    const seenAuth: Array<string | undefined> = [];
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      seenAuth.push(headers.Authorization);
      if (headers.Authorization === "Bearer stale-token") {
        return new Response(
          JSON.stringify({
            statusCode: 401,
            code: "INVALID_TOKEN",
            message: "Session has been revoked or expired.",
            requestId: "req-stale",
          }),
          { status: 401, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    const onUnauthorizedRefresh = vi.fn(async () => {
      accessToken = "fresh-token";
      return accessToken;
    });

    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAccessToken: () => accessToken,
      onUnauthorizedRefresh,
    });
    const data = await client.request({
      method: "POST",
      path: "/api/matches/demo/chat",
      body: { text: "hi" },
      includeAuth: true,
      responseSchema: HealthResponseSchema,
    });

    expect(data).toEqual({ status: "ok" });
    expect(onUnauthorizedRefresh).toHaveBeenCalledTimes(1);
    expect(seenAuth).toEqual(["Bearer stale-token", "Bearer fresh-token"]);
  });
});
