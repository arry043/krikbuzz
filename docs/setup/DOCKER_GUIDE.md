# Docker Guide

Krikbuzz Live ships with three Compose files and multi-stage native multi-arch (`arm64` / `amd64`) Dockerfiles.

## Compose Files

| File                | Purpose                                                                                |
| ------------------- | -------------------------------------------------------------------------------------- |
| `compose.yaml`      | Production-equivalent local stack (`target: runner`, non-root users, no source mounts) |
| `compose.dev.yaml`  | Development override (`target: dev`, hot reload, `src/` bind mounts only)              |
| `compose.test.yaml` | Isolated disposable project (`krikbuzz-test`) for persistence & integration checks     |

## Networking

- Private bridge network: `krikbuzz_net`.
- Inside containers, apps resolve `postgres:5432` and `redis:6379` via Docker DNS.
- Host port bindings are restricted to loopback (`127.0.0.1`):
  - Proxy: `127.0.0.1:${PROXY_PORT:-8080}`
  - PostgreSQL: `127.0.0.1:${POSTGRES_PORT:-5432}`
  - Redis: `127.0.0.1:${REDIS_PORT:-6379}`
- Application containers (`api-a`, `web`, `simulator`, `worker`, `relay`) publish no host ports directly.

## Nginx Routing (`infrastructure/nginx/default.conf`)

- `/api/*` and `/api` → `api-a:4000` (prefix and query strings preserved verbatim, no buffering, no trailing-slash redirect)
- `/ws` → `api-a:4000` (HTTP/1.1 WebSocket upgrade headers configured for PHASE-03+)
- `/` → `web:3000` (supports Next.js HMR upgrades in dev mode)

## Named Volumes & Persistence

- `krikbuzz_pgdata`: PostgreSQL data directory (`/var/lib/postgresql/data`).
- `krikbuzz_redisdata`: Redis AOF + RDB directory (`/data`), configured with `--appendonly yes --maxmemory-policy noeviction` for BullMQ compatibility.

Normal `npm run docker:down` preserves all named volumes.

## Operating Modes

```sh
# Production-equivalent local build (default)
npm run docker:up
npm run docker:status
npm run docker:health
npm run docker:down

# Full Docker development (hot reload)
npm run docker:dev
npm run docker:dev:down

# Rebuild images without deleting volumes
npm run docker:rebuild

# Infrastructure only (for host dev)
npm run docker:infra
npm run docker:infra:down

# Isolated persistence verification (creates & destroys krikbuzz-test only)
npm run test:persistence
```

## Destructive Reset

`npm run docker:reset` removes local `krikbuzz_pgdata` and `krikbuzz_redisdata` volumes. It:

- Refuses to run against production or external database URLs.
- Requires an interactive TTY and typing `RESET krikbuzz-live`.
- Never executes global Docker prune commands or touches unrelated volumes.
