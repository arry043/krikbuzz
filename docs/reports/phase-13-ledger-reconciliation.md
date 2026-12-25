# PHASE-13 Ledger Reconciliation

- `getMatchInsights` computes Manhattan, Worm, Run-Rate, Scoring Distribution, Wagon Wheel, Rolling Momentum, Partnerships, and Fall of Wickets from the same single `balls` query snapshot (`seq <= asOfSeq`), ensuring all charts and accessible tables reconcile to the exact same `lastSeq` and `totalRuns`.
