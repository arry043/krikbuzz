# PHASE-03 Engineering Report — First End-to-End Live Delivery

**Verdict**: `PHASE-03: PASS`  
**Date**: 2026-12-24  
**Target**: M2 (Live feed & data model) + M3 (Native WebSocket & basic ordered replay)

## 1. End-to-End Pipeline Verified

`apps/simulator` → `@krikbuzz/cricket-engine` → PostgreSQL ACID transaction (`commitNextDelivery` + `outbox_events`) → `apps/worker/src/relay.ts` (`FOR UPDATE SKIP LOCKED` + Redis `PUBLISH`) → `apps/api` `WebsocketService` (`/ws` Hub A) → Connected Browsers (`apps/web` `useLiveMatch`)

## 2. Verification Summary

- **Live Delivery Trace**: Recorded in [phase-03-delivery-trace.csv](./phase-03-delivery-trace.csv) via `node scripts/verification/verify-phase03.mjs` against `http://127.0.0.1:8080`.
  - Native `/ws?matchId=demo&since=...` replay + live stream matched `GET /api/matches/demo/balls?since=...` 1:1 with strictly increasing contiguous `seq`.
- **Two-Browser Synchronization**: Verified in [live-match.e2e.spec.ts](../../tests/e2e/live-match.e2e.spec.ts) (`12/12` Playwright tests passing against `http://localhost:8080`), confirming real `/ws?matchId=demo` connections, synchronized live sequence progression across two independent browser contexts, and zero mobile horizontal overflow.
- **Scheduler & Relay Cadence**: Simulator maintains ~2,500 ms interval (`10–81 ms` transaction duration); Relay picks up outbox events in `12–42 ms` and publishes to Redis in `0–9 ms`.
- **Admin Simulation Guard**: `POST /api/matches/demo/simulate` returns `401` for guests, `403` for fans, and `200` with a committed `Ball` for authenticated administrators.
