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

  const category =
    typeof obj.category === "string" && VALID_CATEGORIES.has(obj.category as ModerationCategory)
      ? (obj.category as ModerationCategory)
      : obj.allowed
        ? "clean"
        : "harassment";

  const severity =
    obj.severity === "none" ||
    obj.severity === "low" ||
    obj.severity === "medium" ||
    obj.severity === "high"
      ? obj.severity
      : obj.allowed
        ? "none"
        : "high";

  return {
    allowed: obj.allowed,
    severity,
    category,
    language:
      typeof obj.language === "string" && obj.language.trim() ? obj.language.trim() : "unknown",
    reason:
      typeof obj.reason === "string" && obj.reason.trim()
        ? obj.reason.trim().slice(0, 200)
        : obj.allowed
          ? "Message approved."
          : "Message violates community guidelines.",
    provider,
    latencyMs,
  };
}
