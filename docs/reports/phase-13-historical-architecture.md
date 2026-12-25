# PHASE-13 Historical Architecture

- **Locator**: `matchId + cycleId + seq` (`cycle_no` public numeric cycle + global monotonic `seq`).
- **Sequence-Bounded Reconstruction**: `getHistoricalSnapshotAtSeq` queries `balls` where `cycle_id = cycle.id AND innings = targetBall.innings AND seq <= targetSeq`, rebuilding batting, bowling, partnerships, fall of wickets, and commentary strictly up to `targetSeq`.
- **Live Cursor Separation**: Entering historical view via `/matches/[id]?cycle=...&seq=...` or `/matches/[id]/insights` never mutates `useLiveMatchStore`'s `lastSeq` or WebSocket subscription.
