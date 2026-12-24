# ADR-006: Transactional Outbox & Redis Relay

- **Status**: Accepted
- **Date**: 2026-12-24
- **Phase**: PHASE-03

## Decision

Never call Redis inside PostgreSQL scoring transactions. Write durable events to `outbox_events` in the scoring transaction and claim them asynchronously in `apps/worker/src/relay.ts` using `FOR UPDATE SKIP LOCKED` with short leases (`5000 ms`) and exponential retry backoff.
