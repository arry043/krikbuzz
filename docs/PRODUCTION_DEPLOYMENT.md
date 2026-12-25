# Production Deployment Guide (PHASE-08)

## Topology

`infrastructure/production/compose.prod.yaml` orchestrates:

- `postgres` (PostgreSQL 17.5 with named volume `pgdata_prod`)
- `redis` (Redis 7.4 with AOF persistence & `REDIS_PASSWORD`)
- `migrate` (Prisma `migrate deploy` one-shot container)
- `api-a` and `api-b` (dual NestJS Fastify + native `ws` instances sharing Redis)
- `web` (Next.js 15 production server)
- `simulator` (single authoritative cricket delivery scheduler)
- `relay` (transactional outbox to Redis Pub/Sub publisher)
- `worker` (background AI/moderation/future async jobs)
- `proxy` (Nginx 1.27 load balancer on `least_conn`, HTTP/1.1 + WS upgrades)

## Deployment Steps

1. Copy `infrastructure/production/env.production.example` to `.env.production` on the target host and populate strong random secrets.
2. Run `npm run deploy:check && npm run deploy:validate`.
3. Build and start: `docker compose -f infrastructure/production/compose.prod.yaml --env-file .env.production up -d --build`.
4. Provision admin once: `docker compose -f infrastructure/production/compose.prod.yaml --env-file .env.production exec api-a node ...` or run `db:create-admin`.
5. Verify public health & smoke checks: `VERIFY_BASE_URL=https://krikbuzz.arrry.in npm run deploy:smoke`.
6. Run public 50-client fanout baseline: `WS_TARGET_URL=wss://krikbuzz.arrry.in/ws npm run test:ws:public`.
