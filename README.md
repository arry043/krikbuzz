# Krikbuzz Live

**Every Ball. Every Moment. Live.**

Production-grade, real-time cricket match centre with AI.  
**Current Phase:** `PHASE-00` — Project Initialization, Monorepo Architecture & Local Dockerization.

> No live cricket scores, predictions, chat messages, or AI outputs are implemented or fabricated in PHASE-00. Those features arrive in subsequent phases per [IMPLEMENTATION.md](./IMPLEMENTATION.md).

---

## Specifications

| Document                                           | Purpose                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------- |
| [AGENTS.md](./AGENTS.md)                           | Repository conventions, non-negotiable contracts, and handoff rules |
| [PRD.md](./PRD.md)                                 | Product requirements (M1–M7, G1–G2, B1–B3, X1–X11)                  |
| [ARCHITECTURE.md](./ARCHITECTURE.md)               | Service boundaries, sequencing, recovery, and 100k-fan scaling      |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)         | Prisma 6.19.0 schema, supplemental SQL, and transaction protocols   |
| [API_CONTRACT.md](./API_CONTRACT.md)               | Exact HTTP & native WebSocket contracts                             |
| [UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md) | Design tokens, routes, responsive states, and accessibility         |
| [TESTING_STRATEGY.md](./TESTING_STRATEGY.md)       | 510 planned test cases across 16 suites and release gates           |
| [IMPLEMENTATION.md](./IMPLEMENTATION.md)           | Phase 00–17 delivery schedule                                       |

---

## Tech Stack (PHASE-00 Pinned Versions)

- **Runtime & Monorepo:** Node.js 22+, pnpm `10.34.10`, Turborepo `2.11.17`, TypeScript `5.9.3` (strict)
- **Frontend (`apps/web`):** Next.js `15.5.31` (App Router, standalone), React `19.3.1`, Tailwind CSS `4.3.5`, TanStack Query `5.108.9`, Zustand `5.1.1`, Lucide React `1.96.0`
- **Backend (`apps/api`):** NestJS `11.2.15` (Express adapter), Helmet `9.0.0`, Zod `3.25.76`
- **Services (`apps/simulator`, `apps/worker`):** Standalone TypeScript processes (`worker` & `relay` entry points)
- **Data & Infra:** PostgreSQL `17.5-alpine`, Redis `7.4-alpine` (AOF + `noeviction`), Nginx `1.27-alpine`, Docker Compose
- **Quality & Testing:** ESLint `9.39.5`, Prettier `3.10.3`, Vitest `3.2.4`, Supertest `7.3.2`, Husky `9.1.7`, lint-staged `17.7.1`

> Prisma ORM and `@prisma/client` will be pinned to `6.19.0` in **PHASE-02**.

---

## Repository Structure

```text
krikbuzz-live/
├── apps/
│   ├── web/              # @krikbuzz/web — Next.js App Router shell
│   ├── api/              # @krikbuzz/api — NestJS health & readiness API
│   ├── simulator/        # @krikbuzz/simulator — IDLE (PHASE-04)
│   └── worker/           # @krikbuzz/worker — worker & relay entry points (IDLE)
├── packages/
│   ├── contracts/        # @krikbuzz/contracts — Zod DTOs & constants
│   ├── config/           # @krikbuzz/config — typed env validation (secret-safe)
│   ├── logger/           # @krikbuzz/logger — structured redacted logger
│   ├── database/         # @krikbuzz/database — pg Pool & ping helper (prisma/ ready for PHASE-02)
│   ├── redis/            # @krikbuzz/redis — ioredis client factory & ping helper
│   ├── ui/               # @krikbuzz/ui — design tokens & cn() helper
│   ├── cricket-engine/   # @krikbuzz/cricket-engine — skeleton (PHASE-04)
│   ├── realtime/         # @krikbuzz/realtime — skeleton (PHASE-03 / PHASE-05)
│   ├── ai/               # @krikbuzz/ai — skeleton (PHASE-09+)
│   ├── eslint-config/    # @krikbuzz/eslint-config — shared ESLint config
│   └── typescript-config/# @krikbuzz/typescript-config — base/node/nestjs/nextjs/library configs
├── infrastructure/
│   ├── nginx/            # Reverse proxy routing (/ → web, /api/* & /ws → api-a)
│   ├── docker/
│   ├── scripts/
│   └── monitoring/
├── scripts/              # setup, doctor, dev, docker CLI, verification, utilities
├── tests/                # unit, contract, integration, e2e, load, resilience, ai-evaluation
├── docs/                 # setup guides, decisions, reports, assets
├── .github/workflows/    # CI workflow (format, lint, build, typecheck, tests, compose)
├── compose.yaml          # Production-equivalent local Docker stack
├── compose.dev.yaml      # Full Docker development override (hot reload)
└── compose.test.yaml     # Isolated disposable test stack (persistence checks)
```

---

## Prerequisites

- **Node.js** `>= 22.0.0` (`.nvmrc` pins `22`)
- **pnpm** `10.34.10` (enable via `corepack enable pnpm`)
- **Docker Desktop** (or Docker Engine with Compose v2+/v5+)

> Apple Silicon (ARM64) runs natively with multi-arch Alpine images (`node:22-alpine`, `postgres:17.5-alpine`, `redis:7.4-alpine`, `nginx:1.27-alpine`).

---

## Quick Start

```sh
# 1. Inspect environment prerequisites
npm run doctor

# 2. Idempotent setup (.env with generated local secrets, pnpm install, Compose validation)
npm run setup

# 3. Start full local Docker stack (Nginx proxy on http://localhost:8080)
npm run docker:up

# 4. Verify everything end-to-end
npm run verify:setup
```

Open **http://localhost:8080**

- Liveness contract: `curl -fsS http://localhost:8080/api/health` → `{"status":"ok"}`
- Readiness probe: `curl -fsS http://localhost:8080/api/health/ready` → `{"status":"ready"}`

---

## Execution Modes

| Mode                                                                              | Command                                     | URLs                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------- |
| **Host Development** (Next/Nest/Sim/Worker/Relay on host, PG/Redis in Docker)     | `npm run dev`                               | Web `http://localhost:3000`, API `http://localhost:4000` |
| **Full Docker Development** (all containers with hot reload)                      | `npm run docker:dev`                        | App `http://localhost:8080`                              |
| **Production-Equivalent Docker** (default `docker:up`, non-root optimized builds) | `npm run docker:up` / `npm run docker:prod` | App `http://localhost:8080`                              |

Do not run Host Development and Full Docker modes simultaneously — built-in preflight checks prevent accidental conflicts.

See [docs/setup/LOCAL_DEVELOPMENT.md](./docs/setup/LOCAL_DEVELOPMENT.md) and [docs/setup/DOCKER_GUIDE.md](./docs/setup/DOCKER_GUIDE.md) for details.

---

## Root Command Reference

Both `npm run <cmd>` and `pnpm <cmd>` work from the repository root. Only `pnpm-lock.yaml` is maintained.

| Category          | Commands                                                                                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setup             | `npm run setup`, `npm run setup:env`, `npm run doctor`, `npm run verify:setup`                                                                                                                             |
| Host Dev          | `npm run dev`, `npm run dev:web`, `npm run dev:api`, `npm run dev:simulator`, `npm run dev:worker`, `npm run dev:relay`, `npm run dev:infra`, `npm run dev:stop`                                           |
| Docker            | `npm run docker:up`, `npm run docker:down`, `npm run docker:build`, `npm run docker:rebuild`, `npm run docker:restart`, `npm run docker:status`, `npm run docker:logs`, `npm run docker:health`            |
| Docker Modes      | `npm run docker:infra`, `npm run docker:infra:down`, `npm run docker:dev`, `npm run docker:dev:down`, `npm run docker:prod`, `npm run docker:prod:down`, `npm run docker:reset` (interactive confirmation) |
| Service Logs      | `npm run docker:logs:web`, `docker:logs:api`, `docker:logs:postgres`, `docker:logs:redis`, `docker:logs:simulator`, `docker:logs:worker`, `docker:logs:relay`, `docker:logs:proxy`                         |
| Build & Quality   | `npm run build`, `build:web`, `build:api`, `build:simulator`, `build:worker`, `build:packages`, `lint`, `lint:fix`, `format`, `format:check`, `typecheck`, `check`, `clean`                                |
| Testing           | `npm test`, `npm run test:unit`, `npm run test:contract`, `npm run test:integration`, `npm run test:persistence`                                                                                           |
| Future (Reserved) | `db:*` (PHASE-02), `test:e2e` (PHASE-01+) — honestly exit non-zero until implemented                                                                                                                       |

---

## Environment Configuration

One root `.env` file configures local development (created by `npm run setup:env`, ignored by Git).  
Placeholder template lives in [.env.example](./.env.example).

- If localhost ports `5432` or `6379` are already occupied by existing host services, `setup:env` automatically selects `5433` / `6380` in your ignored local `.env` without modifying unrelated host processes.
- Inside Docker Compose, services always resolve PostgreSQL and Redis via Docker DNS (`postgres:5432`, `redis:6379`).
- PHASE-00 requires **no** AI API keys, **no** VAPID keys, and **no** external cloud accounts.
- Server secrets are never exposed via `NEXT_PUBLIC_*`.

---

## Docker Services (PHASE-00)

| Service                             | Port Binding                      | Status in PHASE-00                                                |
| ----------------------------------- | --------------------------------- | ----------------------------------------------------------------- |
| `proxy` (`nginx:1.27-alpine`)       | `127.0.0.1:${PROXY_PORT}:80`      | Routes `/` → `web`, `/api/*` & `/ws` → `api-a`                    |
| `web` (`apps/web`)                  | internal `3000`                   | Next.js standalone shell with real API connectivity check         |
| `api-a` (`apps/api`)                | internal `4000`                   | NestJS liveness (`/api/health`) & readiness (`/api/health/ready`) |
| `postgres` (`postgres:17.5-alpine`) | `127.0.0.1:${POSTGRES_PORT}:5432` | Persistent named volume `krikbuzz_pgdata`                         |
| `redis` (`redis:7.4-alpine`)        | `127.0.0.1:${REDIS_PORT}:6379`    | Persistent named volume `krikbuzz_redisdata`, AOF + `noeviction`  |
| `simulator` (`apps/simulator`)      | none                              | `IDLE` (cricket engine begins in PHASE-04)                        |
| `worker` (`apps/worker`)            | none                              | `IDLE` (AI & push handlers begin in PHASE-10+)                    |
| `relay` (`apps/worker`)             | none                              | `IDLE` (outbox relay begins in PHASE-03)                          |

Future Compose services: `migrate` (PHASE-02), `api-b` (PHASE-05).

---

## Feature Implementation Status

| Area                                                     | Status          | Target Phase        |
| -------------------------------------------------------- | --------------- | ------------------- |
| Monorepo, Docker, Nginx, Health/Readiness, Tooling, CI   | **Implemented** | PHASE-00            |
| Shared API contracts & design foundations                | Not started     | PHASE-01            |
| Database schema (24 models), migrations, seed, Auth (M1) | Not started     | PHASE-02            |
| First live ball delivery & native WebSocket (M2/M3)      | Not started     | PHASE-03            |
| Full cricket engine & continuous demo (M2)               | Not started     | PHASE-04            |
| Two WebSocket hubs & ordered replay (G1/M3)              | Not started     | PHASE-05            |
| Predictions & leaderboard (M4)                           | Not started     | PHASE-07            |
| Chat & moderation (M5)                                   | Not started     | PHASE-09            |
| AI commentary, summaries, Ask (M6/G2)                    | Not started     | PHASE-10 / PHASE-11 |
| Push (B1), Offline PWA (B2), Voice Ask (B3)              | Not started     | PHASE-11 / PHASE-12 |

No test login accounts exist yet — authentication and seed fixtures arrive in **PHASE-02**.

---

## Security & Secret Management

- Private `.env*` files, keys, certificates, dumps, and local data directories are gitignored.
- `@krikbuzz/config` omits secret values from validation errors.
- `@krikbuzz/logger` redacts passwords, tokens, authorization headers, cookies, API keys, VAPID keys, and database/Redis URL credentials.
- Production Docker containers run as non-root users (`nextjs` / `krikbuzz`) under `tini`.

---

## AI Usage Log

| Date       | Tool / Model                  | Task                                                                                                                                                                            | Review & Verification                                                                                                      |
| ---------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-23 | Antigravity (Google DeepMind) | PHASE-00 scaffolding: monorepo, shared packages, Next.js shell, NestJS health/readiness API, idle simulator/worker/relay, Dockerfiles, Compose, Nginx, scripts, tests, CI, docs | Verified via lint, format, typecheck, unit/contract tests, production builds, Docker runtime modes, and persistence checks |

---

## Known Limitations (PHASE-00)

- Prisma schema, migrations, and database seeding are intentionally deferred to PHASE-02.
- Native WebSocket runtime endpoint (`/ws`) is proxied by Nginx but implemented in PHASE-03 / PHASE-05.
- `simulator`, `worker`, and `relay` run in explicit `IDLE` mode.
- Playwright E2E suite is scheduled for PHASE-01+ (`npm run test:e2e` exits with code 2).
- GitHub Actions workflow is created at `.github/workflows/ci.yml` and has not yet run on GitHub until pushed to a remote repository.
