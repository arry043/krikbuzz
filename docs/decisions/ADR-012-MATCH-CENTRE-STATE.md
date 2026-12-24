# ADR-012: Shared Match Layout Subscription & Historical Isolation

- **Status**: Accepted (PHASE-06)
- **Context**: Switching between `/matches/[id]`, `/matches/[id]/scorecard`, and `/matches/[id]/commentary` should not tear down and recreate the WebSocket connection, and viewing a completed cycle must never overwrite the live scoreboard or IndexedDB cursor.
- **Decision**: `apps/web/src/app/matches/[id]/layout.tsx` owns the single `useLiveMatch(id)` hook for the match route group. Historical `ScorecardView` and `CommentaryView` accept independent `cycleId` and `innings` state and only auto-refresh when viewing the active live cycle.
