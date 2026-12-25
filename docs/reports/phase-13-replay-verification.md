# PHASE-13 Replay Verification

- **Attempt-Level Navigation**: `listReplayAttempts` returns every legal and illegal delivery (`wide`, `noball`) as a distinct step keyed by `seq`.
- **Stale Response Protection**: `InsightsView` uses `reqGenRef` request-generation guards and `AbortController` in `LiveMatchContent` so slow responses for earlier sequences cannot overwrite newer selections.
- **Prediction Lock**: Historical view hides/disables `PredictionWidget` in UI and backend `POST /api/matches/:id/predictions` enforces current open window + first-attempt lock.
