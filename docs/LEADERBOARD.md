# Leaderboard & Personal Analytics

## Ranking Rules

- **Cycle Scope** (`GET /api/matches/:id/leaderboard?scope=cycle`): Current or specified `cycleId` standings.
- **All-Time Scope** (`GET /api/matches/:id/leaderboard?scope=all`): Aggregated across all cycles of the match.
- **Tie-Breaking**: `points DESC`, then `exact DESC`, then `user_id ASC`.

## Reconciliation

- `npm run predictions:reconcile` verifies that every row in `leaderboard_entries` equals the exact sum of settled predictions in `predictions` for that user and cycle.
