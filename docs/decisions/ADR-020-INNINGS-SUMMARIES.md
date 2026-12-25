# ADR-020: Evidence-Linked Innings Summaries with Exactly Three Highlights

- **Status**: Accepted
- **Date**: 2026-12-25
- **Phase**: PHASE-10

## Decision

1. Bind every summary job to the completed `innings_id` and `cycle_id` (`ai_summary:<cycleUuid>:<innings>`), never to the mutable active match pointer, so historical summaries stay isolated across cycle rollovers.
2. Build a deterministic `InningsEvidencePacket` and `HighlightCandidate` registry (`TOP_BATTER`, `BEST_BOWLER`, `HIGHEST_PARTNERSHIP`, `HIGHEST_SCORING_OVER`, `BOUNDARY_TOTAL`, `INNINGS_TOTAL`).
3. Enforce **exactly three** distinct `candidateId`s and categories in `validateInningsSummaryOutput`, resolving `ballSeqs` strictly from trusted candidate records.
4. Surface summaries on `/matches/[id]/scorecard` via `InningsSummaryCard` and real-time `innings_summary` WebSocket events.
