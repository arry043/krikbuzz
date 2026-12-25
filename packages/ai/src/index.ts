export {
  AiProviderError,
  type AiStructuredProvider,
  type AiStructuredRequest,
  type AiStructuredResponse,
} from "./providers/provider.interface";
export { GeminiProvider } from "./providers/gemini.provider";
export { GroqProvider } from "./providers/groq.provider";
export { CircuitBreaker, ConcurrencyLimiter, withRetry } from "./resilience/resilience";
export { normalizeModerationText } from "./moderation/normalization";
export {
  ModerationUnavailableError,
  parseModerationModelOutput,
  type ModerationCategory,
  type ModerationDecision,
} from "./moderation/moderation.schema";
export { ModerationService, type ModerationServiceOptions } from "./moderation/moderation.service";

export const AI_PACKAGE_STATUS = {
  package: "@krikbuzz/ai",
  phase: "PHASE-09",
  providers: ["gemini", "groq"],
  moderationReady: true,
} as const;
