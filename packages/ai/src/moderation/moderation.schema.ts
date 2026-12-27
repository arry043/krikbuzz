export type ModerationCategory =
  "clean" | "profanity" | "harassment" | "hate_speech" | "spam" | "self_harm";

export interface ModerationDecision {
  allowed: boolean;
  severity: "none" | "low" | "medium" | "high";
  category: ModerationCategory;
  language: string;
  reason: string;
  provider: "local_rules" | "gemini" | "groq";
  latencyMs: number;
}

export class ModerationUnavailableError extends Error {
  readonly statusCode = 503;
  readonly code = "MODERATION_UNAVAILABLE";

  constructor(message = "Chat moderation is temporarily unavailable.") {
    super(message);
    this.name = "ModerationUnavailableError";
  }
}

const VALID_CATEGORIES = new Set<ModerationCategory>([
  "clean",
  "profanity",
  "harassment",
  "hate_speech",
  "spam",
  "self_harm",
]);

export function parseModerationModelOutput(
  json: unknown,
  provider: "gemini" | "groq",
  latencyMs: number,
): ModerationDecision | null {
  if (!json || typeof json !== "object") return null;
  const obj = json as Record<string, unknown>;
  if (typeof obj.allowed !== "boolean") return null;

  const { category, severity, language, reason } = obj;
  if (
    typeof category !== "string" ||
    !VALID_CATEGORIES.has(category as ModerationCategory) ||
    (severity !== "none" && severity !== "low" && severity !== "medium" && severity !== "high") ||
    typeof language !== "string" ||
    !language.trim() ||
    typeof reason !== "string" ||
    !reason.trim()
  )
    return null;
  if (obj.allowed !== (category === "clean") || obj.allowed !== (severity === "none")) return null;
  return {
    allowed: obj.allowed,
    category: category as ModerationCategory,
    severity,
    language: language.trim(),
    reason: reason.trim().slice(0, 200),
    provider,
    latencyMs,
  };
}
