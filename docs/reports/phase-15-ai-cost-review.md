# PHASE-15 AI Validation, Availability & Cost Review

- **Candidate SHA**: `58794803c67fbf99bd402b1fe45e466859c6e88d` (local rehearsal)
- **Date**: 2026-12-27

## 1. Functional & Grounding Verification

- **AI Commentary & Innings Summaries (`packages/ai/tests/commentary-summary.test.ts`, `packages/database/tests/integration/ai-reconciliation.test.ts`)**:
  - Delayed provider responses never block `commitNextDelivery` or WebSocket ball fan-out.
  - Invalid factual output (wrong runs/wickets/names) is rejected by `validateCommentaryOutput` / `validateInningsSummaryOutput` and retried or falls back to `buildDeterministicBallLine` / `buildDeterministicInningsSummary`.
  - Ready innings summaries require **exactly 3 distinct evidence-linked highlights** (`innings_summaries_check` DB constraint + schema validation) attached to their original `innings_id` and `cycle_id`.
- **Ask the Match (`packages/ai/tests/ask-intent.test.ts`, `apps/api/src/modules/ask/tests/ask-oracle.test.ts`)**:
  - Prompt/SQL injection and secret-retrieval attempts are blocked before execution.
  - Historical World Cup and future-score questions are refused before provider classification (`6f6022a`).
  - Statistical execution runs inside a `RepeatableRead` PostgreSQL snapshot transaction (`executeGroundedAskQuery`) with deterministic tie handling and private `AskHistory` isolation.
- **Multilingual Moderation (`packages/ai/tests/moderation.test.ts`, `apps/api/src/modules/chat/tests/chat-distributed.test.ts`)**:
  - Production Compose sets `MODERATION_ALLOW_LOCAL_RULES=false` (`5879480`): without live moderation provider credentials, chat fails closed with `503 MODERATION_UNAVAILABLE` and never publishes unapproved messages.

## 2. Daily Volume & Cost Extrapolation (Target Cadence)

At the target delivery cadence of `2.5s` per delivery attempt (`24` deliveries/min):

- **Extrapolated daily deliveries**: `34,560` deliveries/day.
- **Extrapolated daily innings summaries**: ~`170`–`300` innings/day (20 overs T20 cycles).
- **Measured local AI budget guard**: `AiBudgetService` enforces Redis daily token/request caps so runaway retries degrade gracefully to deterministic fallback (`deterministic_fallback`).
- **Live External Provider Limitation**: `.env` and local Docker rehearsal have no live `GEMINI_API_KEY` or `GROQ_API_KEY` configured; live provider latency, token spend, and billing remain **PENDING authorized live API credentials**.
