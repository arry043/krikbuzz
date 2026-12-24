# PHASE-05 Fault Injection & Recovery Evidence

| Fault / Scenario                                   | Verification Method                      | Result                                                                                                 |
| -------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Cross-instance Redis fan-out (`api-a` & `api-b`)   | `distributed-realtime.test.ts` (TEST A)  | **PASS** — Identical ball delivered to both hubs                                                       |
| Cross-instance ordered replay race (`120 -> 126`)  | `distributed-realtime.test.ts` (TEST B)  | **PASS** — Exact ascending order without duplicates                                                    |
| Missed Redis publication without next ball         | `distributed-realtime.test.ts` (TEST D)  | **PASS** — `pollPrimaryWatermarks` recovered ball from PostgreSQL                                      |
| Duplicate Redis delivery & heartbeat seq isolation | `distributed-realtime.test.ts`           | **PASS** — Duplicate suppressed (`duplicatesSuppressed >= 1`); heartbeat did not advance `lastSentSeq` |
| Admin-only hub diagnostics RBAC                    | `distributed-realtime.test.ts`           | **PASS** — `401` guest, `403` fan on `GET /api/realtime/diagnostics`                                   |
| IndexedDB unavailable & regressive tab write       | `apps/web/tests/unit/checkpoint.test.ts` | **PASS** — Safe fallback + monotonic `(cycleId, lastSeq)` guard                                        |
