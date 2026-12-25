# PHASE-14 Diagnostics (X11)

- **Fan Diagnostics (`/settings`)**: Displays realtime `feedStatus`, applied `lastSeq` and `cycleId`, IndexedDB offline checkpoint timestamp, Service Worker version, and sanitized JSON copy without secrets.
- **Operator Diagnostics (`/admin/system` & `GET /api/admin/system`)**: Measures real PostgreSQL query latency, Redis `PING` latency, pending outbox counts (`realtime`, `ai`, `push`), active/disabled push subscriptions, and process uptime.
