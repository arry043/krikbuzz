# ADR-010: Primary PostgreSQL Watermark Reconciliation & Slow-Client Backpressure

- **Status**: Accepted (PHASE-05)
- **Context**: If Redis Pub/Sub drops a message or reconnects and no subsequent delivery arrives yet, a connected hub must still deliver committed balls without waiting for `seq + 1`.
- **Decision**: `WebsocketService` runs a non-overlapping `400ms` primary watermark poll across active matches, fetching missed ranges once per match and fanning out to lagging live sockets. Sockets exceeding `MAX_BUFFER_BYTES` (`1 MiB`) are closed with `1013` so healthy clients are never blocked.
