# ADR-005: Single Authoritative Delivery Writer

- **Status**: Accepted
- **Date**: 2026-12-24
- **Phase**: PHASE-03 / PHASE-04

## Decision

Centralize all ball commitments in `commitNextDelivery()` inside `@krikbuzz/database`, shared by `apps/simulator`, `apps/api` (`POST /api/matches/:id/simulate`), and integration tests. Acquire `FOR UPDATE` on `match_state` before `overs`, recheck `next_due_at <= NOW()` for scheduled ticks, and commit `balls`, projections, state, and `outbox_events` in one transaction.
