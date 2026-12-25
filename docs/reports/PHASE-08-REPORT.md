# PHASE-08 Report — Production Deployment Readiness

- **Date**: 2026-12-25
- **Status**: **PARTIALLY COMPLETE** (Local production configuration, Nginx proxy config, PostgreSQL backup/restore tooling, and local smoke checks verified; external VPS provisioning, `krikbuzz.arrry.in` DNS/TLS, and public 50-client test are **BLOCKED / DEFERRED** pending explicit owner hosting authorization).

## Implemented Artifacts

- `infrastructure/production/compose.prod.yaml` (dual `api-a`/`api-b`, `web`, `simulator`, `relay`, `worker`, `postgres`, password-protected `redis`, `migrate`, `proxy`)
- `infrastructure/production/nginx/prod.conf` (`least_conn`, HTTP/1.1 WS upgrade, `proxy_buffering off`, `proxy_next_upstream_tries 1` on `/api/`)
- `infrastructure/production/env.production.example` (placeholder template only)
- `scripts/deployment/{deploy-cli.mjs,backup-cli.mjs}` (`deploy:check`, `deploy:validate`, `deploy:smoke`, `deploy:rollback`, `db:backup`, `db:backup:verify`, `db:restore:check`)
- `docs/{PRODUCTION_DEPLOYMENT.md,DNS_AND_TLS.md,BACKUP_AND_RESTORE.md}` and `docs/decisions/ADR-015-PRODUCTION-DEPLOYMENT.md`

## Local Verification Evidence

- `npm run test:phase08`: passed (`compose.prod.yaml` validated, restore-check passed).
- `npm run verify:phase08` against `http://127.0.0.1:8080`:
  - `db:backup` created `1,052,395`-byte `pg_dump` snapshot and `db:backup:verify` passed.
  - `deploy:smoke` passed all 8 HTTP checks (`/api/health`, `/api/health/ready`, `/api/matches`, `/api/matches/demo`, `/api/matches/demo/leaderboard?scope=cycle`, `/`, `/matches`, `/matches/demo`).
