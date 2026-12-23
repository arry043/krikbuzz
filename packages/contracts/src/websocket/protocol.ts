import {
  KNOWN_WS_EVENT_TYPES,
  WsServerEventSchema,
  type WsEventType,
  type WsServerEvent,
} from "./events";

export type WsParseResult =
  | { kind: "known"; event: WsServerEvent }
  | { kind: "unknown_event"; type: string }
  | { kind: "invalid_json"; error: string }
  | { kind: "invalid_payload"; type?: string; issues: string[] };

const KNOWN_TYPES_SET = new Set<string>(KNOWN_WS_EVENT_TYPES);

/**
 * Safely decodes an incoming native WebSocket text frame:
 * - Malformed JSON -> { kind: "invalid_json" }
 * - Unrecognized `type` -> { kind: "unknown_event" } (clients ignore per API_CONTRACT.md)
 * - Known `type` with invalid shape -> { kind: "invalid_payload" }
 * - Valid known event -> { kind: "known", event }
 */
export function parseWsFrame(raw: unknown): WsParseResult {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch (err) {
      return {
        kind: "invalid_json",
        error: err instanceof Error ? err.message : "Invalid JSON",
      };
    }
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return {
      kind: "invalid_payload",
      issues: ["WebSocket frame must be a JSON object"],
    };
  }

  const candidateType = (parsed as Record<string, unknown>).type;
  if (typeof candidateType !== "string" || candidateType.length === 0) {
    return {
      kind: "invalid_payload",
      issues: ["WebSocket frame requires a non-empty string 'type' field"],
    };
  }

  if (!KNOWN_TYPES_SET.has(candidateType)) {
    return {
      kind: "unknown_event",
      type: candidateType,
    };
  }

  const result = WsServerEventSchema.safeParse(parsed);
  if (!result.success) {
    return {
      kind: "invalid_payload",
      type: candidateType,
      issues: result.error.issues.map((i) => `${i.path.join(".") || "root"}: ${i.message}`),
    };
  }

  return {
    kind: "known",
    event: result.data,
  };
}

export function isWsEventOfType<T extends WsEventType>(
  event: WsServerEvent,
  type: T,
): event is Extract<WsServerEvent, { type: T }> {
  return event.type === type;
}

export function advancesDeliveryCursor(event: WsServerEvent): boolean {
  return event.type === "ball";
}
