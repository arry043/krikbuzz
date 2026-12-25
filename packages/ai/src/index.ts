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
export {
  AiBudgetExceededError,
  AiBudgetService,
  getUtcDateKey,
  type AiBudgetLimits,
  type AiBudgetSnapshot,
  type BudgetRedisClient,
} from "./budgets/budget.service";
export { buildDeterministicBallLine } from "./commentary/deterministic";
export {
  parseCommentaryModelOutput,
  validateCommentaryOutput,
  type CommentaryFactPacket,
  type CommentaryModelOutput,
  type CommentaryValidationResult,
} from "./commentary/commentary.schema";
export {
  CommentaryGeneratorService,
  type CommentaryGenerationResult,
} from "./commentary/commentary.service";
export {
  parseSummaryModelOutput,
  validateInningsSummaryOutput,
  type HighlightCandidate,
  type HighlightCategory,
  type InningsEvidencePacket,
  type SummaryModelOutput,
  type SummaryValidationResult,
  type ValidatedSummaryHighlight,
} from "./summaries/summary.schema";
export {
  InningsSummaryGeneratorService,
  buildDeterministicInningsSummary,
  type InningsSummaryGenerationResult,
} from "./summaries/summary.service";
export {
  ALLOWED_ASK_INTENTS,
  parseAskIntentOutput,
  type AskIntentPayload,
  type AskIntentType,
} from "./intent/intent.schema";
export { AskIntentExtractor, resolveDeterministicIntent } from "./intent/intent.service";

export const AI_PACKAGE_STATUS = {
  package: "@krikbuzz/ai",
  phase: "PHASE-11",
  providers: ["gemini", "groq"],
  moderationReady: true,
  commentaryReady: true,
  summariesReady: true,
  askIntentReady: true,
} as const;
