# Native WebSocket & Redis Relay Guide

## Native WebSocket Endpoint

- **Path**: `/ws?matchId=<id>&since=<seq>` (Nginx routes `location = /ws` directly to `api-a:4000` with `Upgrade` / `Connection` headers and `proxy_buffering off`).
- **Validation before Upgrade**:
  - `400` for missing/invalid `matchId` or malformed/negative/fractional/duplicate `since`.
  - `403` for untrusted `Origin` header (when present).
  - `404` for unknown `matchId`.
  - `409` for `since > last_seq`.
- **Replay & Ordering**:
  1. Subscribe to Redis channel `krikbuzz:<env>:match:<matchId>:events` and register client in `buffering` mode.
  2. Read high watermark `H = last_seq` from PostgreSQL.
  3. Replay `(since, H]` in ascending `seq` order.
  4. Drain buffered live events in order, deduplicating by `seq` and recovering any gap from PostgreSQL.
  5. Emit `{"type":"sync_complete","matchId":...,"lastSeq":...}` and switch to `live` mode.

## Redis Outbox Relay (`apps/worker/src/relay.ts`)

Claims pending `outbox_events` (`destination = 'realtime'`) via `FOR UPDATE SKIP LOCKED`, publishes to Redis, and marks `published_at` with lease-owner verification.
