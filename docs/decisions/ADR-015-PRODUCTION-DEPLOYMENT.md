# ADR-015: Production Compose Topology & Zero-Sticky-Session Proxy

- **Status**: Accepted
- **Date**: 2026-12-25
- **Phase**: PHASE-08

## Context

Krikbuzz Live requires a single-host or VPS-portable production topology with two API/WS hubs (`api-a`, `api-b`), password-protected Redis, automated PostgreSQL backups, and Nginx WebSocket load balancing without sticky sessions.

## Decision

1. Isolate production Compose and Nginx configuration in `infrastructure/production/{compose.prod.yaml,nginx/prod.conf}` and `.env.production.example` so local development (`compose.yaml` + `compose.dev.yaml`) remains untouched.
2. Use `least_conn` in Nginx for both `/api/` and `/ws` with `proxy_next_upstream_tries 1` on `/api/` to avoid duplicating non-idempotent `POST` requests, and `proxy_buffering off` + `3600s` timeouts on `/ws`.
3. Keep external hosting/DNS procurement gated on explicit owner authorization; validate all Docker Compose, Nginx, and backup/restore scripts locally before remote deployment.
