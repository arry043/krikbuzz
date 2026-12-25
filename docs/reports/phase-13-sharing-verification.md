# PHASE-13 Public Snapshot Sharing Verification

- `ShareSnapshotButton` produces `${origin}/matches/${matchId}?cycle=${cycleId}&seq=${seq}` using public match/cycle/seq identifiers only (zero tokens, session IDs, or private state).
- Uses `navigator.share` when available (ignoring `AbortError` user cancellation without false success) and falls back to `navigator.clipboard.writeText` with explicit success/failure feedback.
