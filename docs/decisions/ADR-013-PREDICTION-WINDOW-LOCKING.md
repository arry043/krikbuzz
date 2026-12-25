# ADR-013: Authoritative Prediction Window & First-Attempt Locking

- **Status**: Accepted
- **Date**: 2026-12-25
- **Phase**: PHASE-07

## Context

Fans predict the run bucket (`0-5`, `6-10`, `11+`) for the upcoming over. A critical invariant is that predictions must lock on the **first attempted delivery** of that over — including wides and no-balls, even when the displayed legal overs counter has not incremented (e.g. `15.0` after a wide in Over 16).

## Decision

1. **Consistent Lock Order**: Both `commitNextDelivery` and `submitPredictionAtomic` acquire PostgreSQL row locks (`SELECT ... FOR UPDATE`) in the exact order: `match_state` -> `overs` (for `(cycle_id, innings, over_no)`).
2. **First-Attempt Lock**: `submitPredictionAtomic` requires `match_state.window.status === "open"`, `overRow.status === "open"`, AND `overRow.first_seq === null`. As soon as `commitNextDelivery` records any delivery (legal or wide/no-ball), it sets `first_seq = nextSeq` and transitions `over.status` to `"started"` (or `"settled"` on ball 6), rejecting any concurrent or late prediction with `409 PREDICTION_CLOSED`.
3. **Database Uniqueness**: `(user_id, cycle_id, innings, over_no)` is enforced by PostgreSQL unique index, translating conflicts to `409 DUPLICATE_PREDICTION`.
4. **Optional Cycle Guard**: Clients may pass `cycleId` to reject stale-cycle submissions with `409 STALE_CYCLE`.
