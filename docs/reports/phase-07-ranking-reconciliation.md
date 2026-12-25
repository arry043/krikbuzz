# PHASE-07 Ranking Reconciliation Evidence

- **Command**: `npm run predictions:reconcile` (`scripts/verification/predictions-cli.mjs reconcile`)
- **Live Docker Result**: `{"ok": true, "checkedEntries": 4, "mismatches": []}`
- **Idempotency Test**: Calling `settleCompletedOverPredictions` a second time on an already-settled over returned `0` newly settled rows and preserved exact `leaderboard_entries` totals.
