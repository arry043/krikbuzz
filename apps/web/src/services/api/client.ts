import {
  ApiErrorResponseSchema,
  HealthResponseSchema,
  ReadinessResponseSchema,
  type HealthResponse,
  type ReadinessResponse,
} from "@krikbuzz/contracts";
import { ApiClientError, parseRetryAfterHeader } from "./errors";

export interface ZodParseable<T> {
  safeParse(input: unknown):
    | { success: true; data: T }
    | {
        success: false;
        error: { issues: Array<{ path: Array<string | number>; message: string }> };
      };
}

export interface ApiClientOptions {
  baseUrl?: string;
  timeoutMs?: number;
  getAccessToken?: () => string | null;
  onUnauthorizedRefresh?: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
}

export interface RequestConfig<TResponse> {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  path: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
  responseSchema?: ZodParseable<TResponse>;
  expectNoContent?: boolean;
  includeAuth?: boolean;
  retryOnUnauthorized?: boolean;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const urlString = `${normalizedBase}${normalizedPath}`;

  if (!query) return urlString;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${urlString}?${qs}` : urlString;
}

export function createApiClient(options: ApiClientOptions = {}) {
  const baseUrl = options.baseUrl ?? "";
  const defaultTimeoutMs = options.timeoutMs ?? 15000;
  const fetchFn = options.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

  async function request<TResponse = void>(config: RequestConfig<TResponse>): Promise<TResponse> {
    const method = config.method ?? "GET";
    const timeoutMs = config.timeoutMs ?? defaultTimeoutMs;
    const url = buildUrl(baseUrl, config.path, config.query);

    const controller = new AbortController();
    let timedOut = false;
    let externalAborted = false;

    const onExternalAbort = () => {
      externalAborted = true;
      controller.abort();
    };

    if (config.signal) {
      if (config.signal.aborted) {
        throw new ApiClientError({ kind: "aborted", message: "Request was cancelled." });
      }
      config.signal.addEventListener("abort", onExternalAbort, { once: true });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(config.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(config.headers ?? {}),
    };

    if (config.includeAuth && options.getAccessToken) {
      const token = options.getAccessToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    let response: Response;
    try {
      response = await fetchFn(url, {
        method,
        headers,
        body: config.body !== undefined ? JSON.stringify(config.body) : undefined,
        cache: "no-store",
        credentials: "include",
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      config.signal?.removeEventListener("abort", onExternalAbort);

      if (externalAborted) {
        throw new ApiClientError({ kind: "aborted", message: "Request was cancelled." });
      }
      if (timedOut) {
        throw new ApiClientError({
          kind: "timeout",
          message: `Request timed out after ${timeoutMs}ms.`,
        });
      }
      throw new ApiClientError({
        kind: "network",
        message: err instanceof Error ? err.message : "Network request failed.",
      });
    }

    clearTimeout(timer);
    config.signal?.removeEventListener("abort", onExternalAbort);

    if (
      response.status === 401 &&
      config.includeAuth &&
      config.retryOnUnauthorized !== false &&
      options.onUnauthorizedRefresh
    ) {
      const refreshedToken = await options.onUnauthorizedRefresh();
      if (refreshedToken) {
        return request<TResponse>({
          ...config,
          retryOnUnauthorized: false,
        });
      }
    }

    const requestId = response.headers.get("x-request-id") ?? undefined;
    const retryAfterSeconds = parseRetryAfterHeader(response.headers.get("retry-after"));

    if (response.status === 204 || config.expectNoContent) {
      if (!response.ok) {
        throw ApiClientError.fromHttpFailure({
          statusCode: response.status,
          requestId,
          retryAfterSeconds,
        });
      }
      return undefined as TResponse;
    }

    const rawText = await response.text();
    let parsedJson: unknown = undefined;
    if (rawText.length > 0) {
      try {
        parsedJson = JSON.parse(rawText) as unknown;
      } catch {
        if (!response.ok) {
          throw ApiClientError.fromHttpFailure({
            statusCode: response.status,
            requestId,
            retryAfterSeconds,
          });
        }
        throw new ApiClientError({
          kind: "invalid_json",
          statusCode: response.status,
          requestId,
          message: "Server returned malformed JSON.",
        });
      }
    }

    if (!response.ok) {
      const errorShape = ApiErrorResponseSchema.safeParse(parsedJson);
      throw ApiClientError.fromHttpFailure({
        statusCode: response.status,
        payload: errorShape.success
          ? errorShape.data
          : (parsedJson as Record<string, unknown> | null),
        requestId,
        retryAfterSeconds,
      });
    }

    if (config.responseSchema) {
      const validated = config.responseSchema.safeParse(parsedJson);
      if (!validated.success) {
        throw new ApiClientError({
          kind: "invalid_response",
          statusCode: response.status,
          requestId,
          message: "Server response failed runtime contract validation.",
          details: {
            issues: validated.error.issues.map(
              (i) => `${i.path.join(".") || "root"}: ${i.message}`,
            ),
          },
        });
      }
      return validated.data;
    }

    return parsedJson as TResponse;
  }

  return {
    request,
    getHealth(signal?: AbortSignal): Promise<HealthResponse> {
      return request({
        method: "GET",
        path: "/api/health",
        signal,
        responseSchema: HealthResponseSchema,
      });
    },
    getReadiness(signal?: AbortSignal): Promise<ReadinessResponse> {
      return request({
        method: "GET",
        path: "/api/health/ready",
        signal,
        responseSchema: ReadinessResponseSchema,
      });
    },
  };
}

export const apiClient = createApiClient();
