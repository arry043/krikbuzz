# ADR-008: Continuous Match-Cycle Rollover

- **Status**: Accepted
- **Date**: 2026-12-24
- **Phase**: PHASE-04

## Decision

Keep `matches.id = 'demo'` permanent and `match_state.last_seq` monotonically increasing across all cycles. On match completion, finalize `match_cycles.end_seq` and `result`, then atomically create `cycle_no + 1` with `start_seq = final_seq + 1`, resetting only innings/over/player projections while preserving all historical cycles and deliveries for replay.
