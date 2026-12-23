import type { ApiErrorResponse } from "@krikbuzz/contracts";

export type ApiClientErrorKind =
  "http" | "timeout" | "aborted" | "network" | "invalid_json" | "invalid_response";

export class ApiClientError extends Error {
  public readonly kind: ApiClientErrorKind;
  public readonly statusCode?: number;
  public readonly code?: string;
  public readonly requestId?: string;
  public readonly retryAfterSeconds?: number;
  public readonly details?: Record<string, unknown>;

  constructor(params: {
    kind: ApiClientErrorKind;
    message: string;
    statusCode?: number;
    code?: string;
    requestId?: string;
    retryAfterSeconds?: number;
    details?: Record<string, unknown>;
  }) {
    super(params.message);
    this.name = "ApiClientError";
    this.kind = params.kind;
    this.statusCode = params.statusCode;
    this.code = params.code;
    this.requestId = params.requestId;
    this.retryAfterSeconds = params.retryAfterSeconds;
    this.details = params.details;
  }

  static fromHttpFailure(params: {
    statusCode: number;
    payload?: Partial<ApiErrorResponse> | null;
    requestId?: string;
    retryAfterSeconds?: number;
  }): ApiClientError {
    return new ApiClientError({
      kind: "http",
      statusCode: params.statusCode,
      code: params.payload?.code ?? `HTTP_${params.statusCode}`,
      message: params.payload?.message ?? `Request failed with status ${params.statusCode}`,
      requestId: params.payload?.requestId ?? params.requestId,
      retryAfterSeconds: params.retryAfterSeconds,
      details: params.payload?.details,
    });
  }
}

export function parseRetryAfterHeader(value: string | null): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isSafeInteger(seconds) && seconds >= 0 ? seconds : undefined;
  }
  const targetMs = Date.parse(trimmed);
  if (!Number.isNaN(targetMs)) {
    const deltaSeconds = Math.ceil((targetMs - Date.now()) / 1000);
    return Math.max(0, deltaSeconds);
  }
  return undefined;
}
