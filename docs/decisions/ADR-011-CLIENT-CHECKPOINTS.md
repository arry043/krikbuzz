# ADR-011: Coherent IndexedDB Match Checkpoints

- **Status**: Accepted (PHASE-05)
- **Context**: Browser reloads or temporary disconnects should restore the last coherent score and cursor immediately without regressing across tabs or storing private credentials.
- **Decision**: `match-checkpoint.ts` stores public `{ schemaVersion, matchId, cycleId, lastSeq, match, recentBalls, freeHit, updatedAt }` atomically inside a single IndexedDB `readwrite` transaction with a monotonic `(cycleId, lastSeq)` guard and safe in-memory fallback.
