# ADR-009: Multi-Instance WebSocket Hubs Without Sticky Sessions

- **Status**: Accepted (PHASE-05)
- **Context**: Scaling beyond one API instance requires `api-a` and `api-b` behind Nginx without requiring sticky sessions for WebSocket correctness.
- **Decision**: Both `api-a` and `api-b` run the identical `@krikbuzz/api` build with distinct `INSTANCE_ID` values, connect to shared PostgreSQL and Redis, maintain independent local `clientsByMatch` registries, and attach `X-Instance-Id` headers on HTTP and WS 101 responses. Nginx routes `/api/*` round-robin and `/ws` via `least_conn`.
- **Consequences**: Reconnecting clients can land on either hub and recover seamlessly from PostgreSQL via `/ws?matchId=<id>&since=<seq>`.
