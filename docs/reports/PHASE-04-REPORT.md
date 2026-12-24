# PHASE-04 Verification Report — Complete Deterministic Cricket Engine & Continuous Demo

**Date:** 2026-12-24  
**Scope:** PHASE-04 (Complete T20 Cricket Engine, Seeded PRNG, Extras/Free Hits/Dismissals, Bowling Quotas, Player/Partnership/FoW Projections, Innings & Chase Lifecycle, Continuous Cycle Rollover, Scorecard/Statistics REST Endpoints, Benchmark & Load Baseline)

---

## 1. Executive Summary

- **PHASE-04 Status:** **PASS**
- All 20-over T20 simulation rules, deterministic seeded PRNG (`mulberry32`), extras (`wide`, `no_ball`), free-hit protections, dismissals (`bowled`, `caught`, `lbw`, `run_out`, `stumped`), strike rotation, 4-over bowler quotas, batting/bowling/partnership projections, innings transitions, run-chase termination, and automatic cycle rollover (`cycleId` increment with `seq` strictly monotonic across cycles) are implemented inside `@krikbuzz/cricket-engine` and persisted atomically through `DeliveryWriterService`.
- Full automated suite (`npm run test:phase04`) passed **64 / 64** tests across 5 Vitest projects (`engine`, `engine-golden`, `engine-property`, `simulation`, `match-api-ws`) against isolated `compose.test.yaml` PostgreSQL & Redis.
- Live Docker verification (`npm run verify:phase04`) passed against `http://127.0.0.1:8080`:
  - `simulator:status`: live `demo` match advancing continuously (`2.5s` cadence, `0` pending outbox backlog).
  - `db:verify:match`: contiguous sequence reconciliation (`1..N`) and batting/bowling/match score reconciliation passed.
  - `verify:phase03`: native `/ws` live stream & REST `/balls` parity verified.
  - `test:ws:50`: 50 concurrent WebSocket clients × 10 live deliveries = **500 / 500** expected receipts, **0** missing/duplicate/reversed/foreign, **0** connection failures (`p50=56ms`, `p95=121ms`, `p99=123ms`, `max=123ms`).
  - `simulator:benchmark`: **1,000** full T20 matches simulated in **185 ms** (**1,287,605 deliveries/sec**).

---

## 2. Implemented Deliverables

| Area                      | Package / App                   | Key Components                                                                                                                                                                                                                     |
| ------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pure Cricket Engine       | `packages/cricket-engine`       | `applyDelivery`, `generateNextOutcome`, `mulberry32` / `advanceRngState`, `selectNextBowler`, `formatOvers`, `calculateRunRate`, `calculateRequiredRunRate`                                                                        |
| Persistence & Projections | `packages/database`             | `DeliveryWriterService`, `MatchQueryService`, `balls.repository.ts`, `outbox.repository.ts` (atomic `balls`, `overs`, `innings`, `batting_stats`, `bowling_stats`, `partnerships`, `match_state`, `match_cycles`, `outbox_events`) |
| Simulator & Relay         | `apps/simulator`, `apps/worker` | Due-time scheduler (`SIMULATOR_INTERVAL_MS=2500`, `FOR UPDATE SKIP LOCKED`), Redis outbox relay (`50ms` cadence, `krikbuzz:<env>:match:<id>:events`)                                                                               |
| REST & Native WS          | `apps/api`                      | `GET /api/matches`, `GET /api/matches/:id`, `GET /api/matches/:id/balls`, `GET /api/matches/:id/scorecard`, `GET /api/matches/:id/partnerships`, `GET /api/matches/:id/statistics`, `POST /api/matches/:id/simulate`, `WS /ws`     |
| Live Match Frontend       | `apps/web`                      | `useLiveMatch`, `useLiveMatchStore` (Zustand), `LiveMatchView` (live scoreboard, over strip, batter/bowler ledgers, chase equation, connection states)                                                                             |
| Documentation & ADRs      | `docs/`                         | `SIMULATOR.md`, `WEBSOCKET.md`, `CRICKET_RULES.md`, `ADR-005` through `ADR-008`                                                                                                                                                    |

---

## 3. Automated Test Results (`npm run test:phase04`)

Executed against isolated `compose.test.yaml` (`postgres-test:55432`, `redis-test:56379`):

| Vitest Project    | Scope                                                                                                                    | Result           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| `engine`          | Legal deliveries, wides, no-balls, free hits, dismissals, strike rotation, bowling quotas, innings/chase/rollover        | **54 / 54 PASS** |
| `engine-golden`   | Golden fixture `145/4 at 15.5 -> wide -> six -> 152/4 at 16.0` (including free-hit/legal-ball accounting)                | **1 / 1 PASS**   |
| `engine-property` | 25 full-match simulations verifying run conservation, legal-ball/over invariants, bowler <= 4 overs, and monotonic state | **2 / 2 PASS**   |
| `simulation`      | Concurrent scheduled writers (`FOR UPDATE` serialization) and 2 complete T20 cycle rollovers in PostgreSQL               | **2 / 2 PASS**   |
| `match-api-ws`    | Match REST snapshots, `/balls` cursor validation & replay, admin `/simulate` RBAC, `/ws` upgrade & catch-up              | **5 / 5 PASS**   |
| **Total**         | **5 test files**                                                                                                         | **64 / 64 PASS** |

---

## 4. Benchmark & Local 50-Client Baseline

### 4.1 Deterministic Engine Benchmark (`npm run simulator:benchmark`)

- **Matches Simulated:** 1,000
- **Elapsed Time:** 185 ms (`1,287,605` deliveries/sec)
- **Average / Median 1st Innings Score:** `196.79` / `198` (Min `108`, Max `276`)
- **Chase Success Rate:** `46.7%` (`467/1000`, Ties: `15`)
- **1st Innings All-Outs:** `84/1000`
- **Total Deliveries:** `238,207` (Fours: `33,279`, Sixes: `18,269`, Wides: `1.91%`, No-balls: `0.90%`)

### 4.2 Local 50-Client WebSocket Fan-Out Baseline (`npm run test:ws:50`)

> Note: Local Docker baseline against `ws://127.0.0.1:8080/ws` (not a substitute for the PHASE-16 public production 50-client evaluation).

- **Clients:** 50
- **Live Deliveries Observed:** 10 (after `since=133`)
- **Expected / Actual Receipts:** `500` / `500`
- **Missing / Duplicates / Reversed / Foreign:** `0 / 0 / 0 / 0`
- **Connection Failures / Unexpected Closes:** `0 / 0`
- **Latency (ms):** `min=40`, `avg=60`, `p50=56`, `p95=121`, `p99=123`, `max=123`

---

## 5. Evidence Artifacts

- Engine Benchmark: [phase-04-engine-benchmark.md](./phase-04-engine-benchmark.md)
- Local 50-Client WS Baseline: [phase-04-realtime-baseline.md](./phase-04-realtime-baseline.md)
- PHASE-03 Delivery Trace: [phase-03-delivery-trace.csv](./phase-03-delivery-trace.csv)
- Live UI Screenshots:
  - `docs/assets/phase-04/desktop-live-match.png`
  - `docs/assets/phase-04/mobile-live-match.png`
