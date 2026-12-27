# PHASE-15 & PHASE-16 Local Evaluator Walkthrough Rehearsal

- **Candidate SHA**: `58794803c67fbf99bd402b1fe45e466859c6e88d`
- **Target**: Production Docker Compose (`kr15_strict27` at `http://127.0.0.1:58580`)
- **Date**: 2026-12-27

| Step | Walkthrough Scenario                                                         | Status            | Notes                                                                        |
| ---- | ---------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------- |
| 1    | Signed-out guest opens live match (`/`, `/matches/demo`)                     | PASS              | Live scoreboard, simulated badge, zero console errors                        |
| 2    | Live deliveries update score every ~2.5s                                     | PASS              | `kr15_strict27` continuous simulator advancing                               |
| 3    | Two independent fans receive consistent events                               | PASS              | `live-match.e2e.spec.ts` + 50-client WS cohort                               |
| 4    | Disconnected fan reconnects across hubs & catches up                         | PASS              | `local-reconnect` (`api-b` 565 -> `api-a` 577 -> 580, 12 replayed + 3 live)  |
| 5    | Registered user submits prediction, locks on first wide, settles             | PASS              | `predictions.test.ts`, `predictions-race.test.ts`, `predictions.e2e.spec.ts` |
| 6    | Leaderboard updates after over settlement                                    | PASS              | `predictions-api.test.ts`, `predictions.e2e.spec.ts`                         |
| 7    | Moderated chat operates (`422` abuse, `429` 6th/10s, `503` without provider) | PASS              | `chat-distributed.test.ts`, `503` verified in prod Compose                   |
| 8    | Ask the Match grounded answer & unsupported refusal                          | PASS              | `ask-oracle.test.ts`, `ask-voice.e2e.spec.ts`                                |
| 9    | AI commentary does not block scoring; 3-highlight innings summaries          | PASS              | `commentary-summary.test.ts`, `ai-reconciliation.test.ts`                    |
| 10   | Historical replay preserves live cursor (`?cycle=&seq=`)                     | PASS              | `insights-replay.e2e.spec.ts`                                                |
| 11   | PWA offline scorecard fallback (`/offline`, IndexedDB checkpoint)            | PASS              | `pwa-offline.e2e.spec.ts`; physical OS install pending                       |
| 12   | Wicket push notification                                                     | PARTIAL / BLOCKED | DB/worker retry & SSRF verified; OS push pending VAPID + HTTPS               |
| 13   | Voice Ask the Match                                                          | PARTIAL / BLOCKED | Speech formatting & UI verified; physical mic pending                        |
| 14   | Admin controls & access restrictions (`401`/`403` + audited step)            | PASS              | `admin-authorization.test.ts`, `routes-23.e2e.spec.ts`                       |
