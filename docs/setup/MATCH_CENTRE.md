# Match Centre Guide (PHASE-06)

## Implemented Routes

- `/` — Primary live match centre (`demo`).
- `/matches` — Live & completed match cycle directory.
- `/matches/[id]` — Dedicated match hub (shared WS subscription via `layout.tsx`).
- `/matches/[id]/scorecard` — Complete batting, bowling, extras, partnerships, and fall of wickets with cycle & innings selectors.
- `/matches/[id]/commentary` — Over-grouped factual ball-by-ball timeline with filters (`all`, `wickets`, `boundaries`, `sixes`, `fours`, `extras`) and cursor pagination.

## Verification Commands

- `npm run test:phase06` — Component + accessibility suites (`test:match-centre`, `test:components`, `test:accessibility`).
- `npm run verify:phase06` — HTTP 200 checks across all routes + Playwright `test:match:e2e`.
