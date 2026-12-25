# ADR-019: Isolated BullMQ AI Commentary & Factual Validation

- **Status**: Accepted
- **Date**: 2026-12-25
- **Phase**: PHASE-10

## Decision

1. Keep the authoritative delivery writer (`delivery-writer.ts`) strictly isolated from external AI calls: it atomically persists a `Commentary` row (`status: "pending"`) and a durable `outbox_events` (`destination: "ai"`, `kind: "ai_commentary"`) intent.
2. Run a dedicated `@krikbuzz/worker` process with BullMQ (`ai-commentary` queue, stable `jobId: commentary_<matchId>_<ballSeq>`) and a periodic `reconcileMissingAiWork` sweep.
3. Validate generated commentary via `validateCommentaryOutput` (outcome consistency, score pair consistency, entity allowlist, length & markup checks) with bounded retry and truthful `deterministic_fallback` (`buildDeterministicBallLine`).
4. Never overwrite an already-accepted `"ready"` canonical commentary row.
