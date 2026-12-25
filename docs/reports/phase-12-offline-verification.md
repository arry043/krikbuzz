# PHASE-12 Offline Verification

- **Atomic IndexedDB Checkpoint**: `match-checkpoint.ts` writes `schemaVersion`, `matchId`, `cycleId`, `lastSeq`, `match`, `recentBalls`, `freeHit`, and `updatedAt` in a single `readwrite` IndexedDB transaction, rejecting regressions where `existing.lastSeq > checkpoint.lastSeq`.
- **Offline Fallback**: `/offline` reads `readMatchCheckpoint("demo")` and renders saved score, recent balls, saved timestamp, and read-only notice, or an honest empty state if no match has been opened online.
- **Offline Write Prevention**: Predictions, chat posting, Ask the Match, and profile mutations remain disabled offline and are never queued via Background Sync.
- **Installed-App Cold Open**: Automated Playwright verifies `/manifest.webmanifest`, `/icons/*`, `/sw.js`, and `/offline`; physical OS installed-app cold-open remains **PENDING manual device verification**.
