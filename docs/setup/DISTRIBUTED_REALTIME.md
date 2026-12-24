# Distributed Realtime Setup & Operations (PHASE-05)

## Topology

`Browser -> Nginx (:8080) -> api-a / api-b (:4000) -> Shared Redis Pub/Sub <- Outbox Relay <- PostgreSQL`

## Operational Commands

- `npm run realtime:status` — Inspect demo match watermark, outbox backlog, and hub distribution.
- `npm run realtime:verify` — Verify `/api/health/ready`, traffic across both `api-a` and `api-b`, and `lastSeq >= 1`.
- `npm run test:ws:distributed` — Run two-instance API-A/API-B integration & exact `120..126` replay tests.
- `npm run test:checkpoint` — Run IndexedDB checkpoint fallback & non-regression unit tests.
- `npm run test:ws:50` — Run 50-client native WebSocket fan-out baseline against `ws://127.0.0.1:8080/ws`.
- `npm run verify:phase05` — Execute `realtime:verify`, `db:verify:match`, and `test:ws:50`.
