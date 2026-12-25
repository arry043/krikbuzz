# ADR-014: Idempotent Over Settlement & Leaderboard Aggregation

- **Status**: Accepted
- **Date**: 2026-12-25
- **Phase**: PHASE-07

## Context

Over completion must settle all `pending` predictions for that over atomically without double-counting points on retries, and publish live standings across both API hubs.

## Decision

1. **Transactional Settlement**: Inside `commitNextDelivery`, when `applied.overCompleted` is true, `settleCompletedOverPredictions` selects only `status = "pending"` predictions for `(cycle_id, innings, over_no)`, computes `classifyOverBucket(overRuns)` and `scorePrediction(bucket, overRuns)` (`10` exact, `3` adjacent, `0` opposite), updates predictions to `status = "settled"`, and atomically increments `leaderboard_entries` (`points`, `exact`, `close`, `misses`, `streak`). Retries find zero `pending` rows.
2. **Incomplete Over Voiding**: When an innings closes early, `voidUnsettledInningsPredictions` transitions remaining `pending` predictions in that innings to `status = "void"` (`points = null`) and closes open future over rows.
3. **Scopes & Tie-Breaking**: `cycle` scope reads `leaderboard_entries` ordered by `points DESC, exact DESC, user_id ASC`; `all` scope aggregates across all cycles of the match via `groupBy` with the same deterministic tie-breaking.
4. **Realtime Broadcast**: Committed settlement emits a `leaderboard` outbox event consumed by `api-a` and `api-b` with monotonic `revision`.
