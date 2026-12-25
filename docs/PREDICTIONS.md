# Over Predictions

## Rules & Scoring Matrix

- Fans predict the total team runs (including extras) scored in the upcoming open over:
  - `0-5` (0 to 5 runs)
  - `6-10` (6 to 10 runs)
  - `11+` (11 or more runs)
- **Scoring**:
  - Exact bucket match: **10 points**
  - Adjacent bucket (`0-5` vs `6-10`, or `6-10` vs `11+`): **3 points**
  - Opposite bucket (`0-5` vs `11+`): **0 points**
- **First-Attempt Locking**: An over locks permanently on its first attempted delivery (including wides and no-balls).

## Endpoints

- `POST /api/matches/:id/predictions` (Bearer) — submit immutable pick for open over (`201` / `400` / `401` / `409`).
- `GET /api/matches/:id/predictions/me` (Bearer) — paginated personal prediction history.
- `GET /api/matches/:id/predictions/me/stats` (Bearer) — accuracy, streaks, ranks, and achievement milestones.
- `GET /api/matches/:id/predictions/distribution` — X6 crowd bucket counts (locked for open overs until user votes).
