export type AskIntentType =
  | "LIVE_PLAYERS"
  | "RECENT_DELIVERIES"
  | "MATCH_SCORE"
  | "TOP_SCORER"
  | "TOP_WICKET_TAKER"
  | "BATTER_STATS"
  | "BOWLER_STATS"
  | "CURRENT_RUN_RATE"
  | "REQUIRED_RUN_RATE"
  | "CHASE_EQUATION"
  | "TARGET"
  | "REMAINING_BALLS"
  | "REMAINING_RUNS"
  | "LAST_DELIVERY"
  | "OVER_SUMMARY"
  | "INNINGS_SUMMARY"
  | "BOUNDARY_COUNT"
  | "EXTRAS_COUNT"
  | "PARTNERSHIP"
  | "HIGHEST_PARTNERSHIP"
  | "HIGHEST_SCORING_OVER"
  | "MATCH_RESULT"
  | "CLARIFICATION_REQUIRED"
  | "DATA_UNAVAILABLE"
  | "UNSUPPORTED";

export interface AskIntentPayload {
  intent: AskIntentType;
  scope: {
    cycle: "CURRENT" | "HISTORICAL";
    cycleId?: number;
    innings: 1 | 2 | "ALL";
  };
  parameters: {
    playerName?: string;
    overNo?: number;
  };
  language: "en" | "hi";
  method: "ai" | "deterministic";
}

export const ALLOWED_ASK_INTENTS = new Set<AskIntentType>([
  "MATCH_SCORE",
  "TOP_SCORER",
  "TOP_WICKET_TAKER",
  "BATTER_STATS",
  "BOWLER_STATS",
  "CURRENT_RUN_RATE",
  "REQUIRED_RUN_RATE",
  "CHASE_EQUATION",
  "TARGET",
  "REMAINING_BALLS",
  "REMAINING_RUNS",
  "LAST_DELIVERY",
  "OVER_SUMMARY",
  "INNINGS_SUMMARY",
  "BOUNDARY_COUNT",
  "EXTRAS_COUNT",
  "PARTNERSHIP",
  "HIGHEST_PARTNERSHIP",
  "HIGHEST_SCORING_OVER",
  "MATCH_RESULT",
  "CLARIFICATION_REQUIRED",
  "DATA_UNAVAILABLE",
  "UNSUPPORTED",
]);

export function parseAskIntentOutput(
  raw: unknown,
  defaultLanguage: "en" | "hi",
): AskIntentPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.intent !== "string" || !ALLOWED_ASK_INTENTS.has(obj.intent as AskIntentType)) {
    return null;
  }

  const scopeObj =
    obj.scope && typeof obj.scope === "object" ? (obj.scope as Record<string, unknown>) : {};
  const paramsObj =
    obj.parameters && typeof obj.parameters === "object"
      ? (obj.parameters as Record<string, unknown>)
      : {};

  const innings =
    scopeObj.innings === 1 || scopeObj.innings === 2 ? scopeObj.innings : ("ALL" as const);
  const cycle = scopeObj.cycle === "HISTORICAL" ? "HISTORICAL" : "CURRENT";
  const cycleId =
    typeof scopeObj.cycleId === "number" &&
    Number.isInteger(scopeObj.cycleId) &&
    scopeObj.cycleId > 0
      ? scopeObj.cycleId
      : undefined;

  return {
    intent: obj.intent as AskIntentType,
    scope: { cycle, cycleId, innings },
    parameters: {
      playerName:
        typeof paramsObj.playerName === "string" && paramsObj.playerName.trim()
          ? paramsObj.playerName.trim().slice(0, 80)
          : undefined,
      overNo:
        typeof paramsObj.overNo === "number" &&
        Number.isInteger(paramsObj.overNo) &&
        paramsObj.overNo >= 1 &&
        paramsObj.overNo <= 20
          ? paramsObj.overNo
          : undefined,
    },
    language: obj.language === "hi" ? "hi" : defaultLanguage,
    method: "ai",
  };
}
