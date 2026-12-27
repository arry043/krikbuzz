# Krikbuzz Live

> **Live on AWS** · https://krikbuzz.arrry.in (simulated match) · [Final acceptance report](docs/reports/FINAL_ACCEPTANCE_REPORT_2026-12-27.md) · [AWS deployment](docs/AWS_DEPLOYMENT.md) · [Known limitations](docs/KNOWN_LIMITATIONS.md) · [Hackathon submission](docs/HACKATHON_SUBMISSION.md). Public 50-client 600-second measurement PASS on `33f9b54`; release sign-off BLOCKED pending signed-out browser evidence and a human release decision. Push/PWA/voice device proof BLOCKED pending a physical device.

**Every Ball. Every Moment. Live.**

Production-grade, real-time cricket match centre with AI.  
**Current Phase:** `PHASE-17` — Final verification and submission preparation. All M1-M7, G1-G2 and B1-B3 features are implemented; see the feature-status table in the final acceptance report for PASS/FAIL/PARTIAL/BLOCKED per area.

> Evaluator path: open the live link signed out (works in incognito, no platform login), or sign up fresh to predict and chat. No admin password is published. The live link is kept up until 31 January 2027 for evaluation.

---

## Specifications (9 Master Documents)

| Document                                           | Authority / Purpose                                                      |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| [AGENTS.md](./AGENTS.md)                           | Repository conventions, non-negotiable contracts, and handoff rules      |
| [PRD.md](./PRD.md)                                 | Product requirements (M1–M7, G1–G2, B1–B3, X1–X11)                       |
| [ARCHITECTURE.md](./ARCHITECTURE.md)               | Service boundaries, sequencing, recovery, and 100k-fan scaling           |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)         | Prisma 6.19.0 schema, supplemental SQL, and transaction protocols        |
| [API_CONTRACT.md](./API_CONTRACT.md)               | Exact 11 mandatory + 19 supporting HTTP & native WebSocket contracts     |
| [DESIGN.md](./DESIGN.md)                           | Visual design authority (`Krikbuzz Live · The cricket edition` V2.0)     |
| [UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md) | Screen behavior, 23 routes, responsive states, accessibility, and motion |
| [TESTING_STRATEGY.md](./TESTING_STRATEGY.md)       | 510 planned test cases across 16 suites and release gates                |
| [IMPLEMENTATION.md](./IMPLEMENTATION.md)           | Phase 00–17 delivery schedule                                            |

---

## Tech Stack

- **Runtime & Monorepo:** Node.js `>=22.0.0`, pnpm `10.34.10`, Turborepo `2.11.17`, TypeScript `5.9.3` (strict)
- **Frontend (`apps/web`):** Next.js `15.5.31` (App Router, standalone), React `19.3.1`, Tailwind CSS `4.3.5`, Radix UI, TanStack Query `5.108.9`, Zustand `5.1.1`, React Hook Form `7.94.0`, `@hookform/resolvers` `7.0.26`, Lucide React `1.96.0`, self-hosted `@fontsource/barlow-condensed`, `@fontsource/source-sans-3`, `@fontsource/noto-sans-devanagari`
- **Backend (`apps/api`):** NestJS `11.2.15` (Express adapter), Helmet `9.0.0`, Zod `3.25.76` (`ZodValidationPipe` + `ApiExceptionFilter`)
- **Services (`apps/simulator`, `apps/worker`):** Standalone TypeScript processes (`worker` & `relay` entry points)
- **Data & Infra:** PostgreSQL `17.5-alpine`, Redis `7.4-alpine` (AOF + `noeviction`), Nginx `1.27-alpine`, Docker Compose
- **Quality & Testing:** ESLint `9.39.5`, Prettier `3.10.3`, Vitest `3.2.4`, Supertest `7.3.2`, React Testing Library `16.3.3`, Playwright `1.66.1`, `axe-core` `4.14.1`, Husky `9.1.7`, lint-staged `17.7.1`

> Prisma ORM and `@prisma/client` are pinned to `6.19.0`.

---

## Repository Structure

```text
krikbuzz-live/
├── apps/
│   ├── web/              # @krikbuzz/web — Next.js shell, API client, stores, dev previews
│   ├── api/              # @krikbuzz/api — NestJS health/readiness, ZodValidationPipe, Request ID
│   ├── simulator/        # @krikbuzz/simulator — IDLE (PHASE-04)
│   └── worker/           # @krikbuzz/worker — worker & relay entry points (IDLE)
├── packages/
│   ├── contracts/        # @krikbuzz/contracts — Zod REST, Ball, Error & 13-event WS schemas
│   ├── ui/               # @krikbuzz/ui — DESIGN.md V2.0 tokens, primitives, layout & cricket UI
│   ├── config/           # @krikbuzz/config — typed env validation (secret-safe)
│   ├── logger/           # @krikbuzz/logger — structured redacted logger
│   ├── database/         # @krikbuzz/database — pg Pool & ping helper (prisma/ ready for PHASE-02)
│   ├── redis/            # @krikbuzz/redis — ioredis client factory & ping helper
│   ├── cricket-engine/   # @krikbuzz/cricket-engine — skeleton (PHASE-04)
│   ├── realtime/         # @krikbuzz/realtime — skeleton (PHASE-03 / PHASE-05)
│   ├── ai/               # @krikbuzz/ai — skeleton (PHASE-09+)
│   ├── eslint-config/    # @krikbuzz/eslint-config — shared ESLint config
│   └── typescript-config/# @krikbuzz/typescript-config — base/node/nestjs/nextjs/library configs
├── infrastructure/       # Nginx reverse proxy, Docker, scripts, monitoring
├── scripts/              # setup, doctor, dev, docker CLI, verification, utilities
├── tests/                # unit, contract, e2e (Playwright), integration, load, resilience
├── docs/                 # setup guides, ADRs, reports, sanitized preview assets
├── .github/workflows/    # Expanded CI (format, lint, build, typecheck, tests, Playwright, secret scan)
├── compose.yaml          # Production-equivalent local Docker stack
├── compose.dev.yaml      # Full Docker development override (hot reload)
└── compose.test.yaml     # Isolated disposable test stack (persistence checks)
```

---

## Quick Start

```sh
# 1. Inspect environment prerequisites
npm run doctor

# 2. Idempotent setup (.env with generated local secrets, pnpm install, Compose validation)
npm run setup

# 3. Start full local Docker development stack (Nginx proxy on http://localhost:8080)
npm run docker:dev

# 4. Verify everything end-to-end
npm run verify:setup
```

Open **http://localhost:8080**

- Liveness contract: `curl -fsS http://localhost:8080/api/health` → `{"status":"ok"}`
- Readiness probe: `curl -fsS http://localhost:8080/api/health/ready` → `{"status":"ready"}`
- Development-only Design System Preview (`NODE_ENV !== "production"`): `http://localhost:8080/dev/design-system`
- Development-only Match Experience Preview (`NODE_ENV !== "production"`): `http://localhost:8080/dev/match-preview`

> Both `/dev/*` preview routes return HTTP `404` when `NODE_ENV=production` (verified in production-equivalent Docker mode).

---

## Execution Modes

| Mode                                                                              | Command                                     | URLs                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------- |
| **Host Development** (Next/Nest/Sim/Worker/Relay on host, PG/Redis in Docker)     | `npm run dev`                               | Web `http://localhost:3000`, API `http://localhost:4000` |
| **Full Docker Development** (all containers with hot reload)                      | `npm run docker:dev`                        | App `http://localhost:8080`                              |
| **Production-Equivalent Docker** (default `docker:up`, non-root optimized builds) | `npm run docker:up` / `npm run docker:prod` | App `http://localhost:8080`                              |

See [LOCAL_DEVELOPMENT.md](./docs/setup/LOCAL_DEVELOPMENT.md), [DOCKER_GUIDE.md](./docs/setup/DOCKER_GUIDE.md), [DESIGN_SYSTEM.md](./docs/setup/DESIGN_SYSTEM.md), [FRONTEND_DEVELOPMENT.md](./docs/setup/FRONTEND_DEVELOPMENT.md), and [TESTING.md](./docs/setup/TESTING.md).

---

## Root Command Reference

Both `npm run <cmd>` and `pnpm <cmd>` work from the repository root. Only `pnpm-lock.yaml` is maintained.

| Category               | Commands                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Setup                  | `npm run setup`, `npm run setup:env`, `npm run doctor`, `npm run verify:setup`                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Host Dev               | `npm run dev`, `npm run dev:web`, `npm run dev:api`, `npm run dev:simulator`, `npm run dev:worker`, `npm run dev:relay`, `npm run dev:infra`, `npm run dev:stop`                                                                                                                                                                                                                                                                                                                                                   |
| Docker                 | `npm run docker:up`, `npm run docker:down`, `npm run docker:build`, `npm run docker:rebuild`, `npm run docker:restart`, `npm run docker:status`, `npm run docker:logs`, `npm run docker:logs:<service>`, `npm run docker:health`, `npm run docker:dev`, `npm run docker:dev:down`, `npm run docker:prod`, `npm run docker:prod:down`, `npm run docker:infra`, `npm run docker:infra:down`, `npm run docker:reset`                                                                                                  |
| Build & Quality        | `npm run build`, `build:web`, `build:api`, `build:simulator`, `build:worker`, `build:packages`, `lint`, `lint:fix`, `format`, `format:check`, `typecheck`, `check`, `clean`                                                                                                                                                                                                                                                                                                                                        |
| Testing & Verification | `npm test`, `test:unit`, `test:contract`, `test:contracts`, `test:api-client`, `test:components`, `test:accessibility`, `test:engine`, `test:engine:golden`, `test:engine:property`, `test:simulation`, `test:match-api`, `test:ws:50`, `test:e2e`, `test:live:e2e`, `test:phase01`, `test:phase02`, `test:phase03`, `test:phase04`, `verify:contracts`, `verify:design`, `verify:phase02`, `verify:phase03`, `verify:phase04`, `simulator:status`, `simulator:benchmark`, `db:verify:match`, `playwright:install` |
| Database               | `db:generate`, `db:migrate`, `db:deploy`, `db:seed`, `db:validate`, `db:status`, `db:backup`                                                                                                                                                                                                                                                                                                                                                                                                                       |

---

## Feature Implementation Status

| Area                                                                                                                                    | Status          | Target Phase        |
| --------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------- |
| Monorepo, Docker, Nginx, Health/Readiness, CI                                                                                           | **Implemented** | PHASE-00            |
| Shared runtime contracts, Editorial Design System (`DESIGN.md` V2.0), API validation/tracing, typed API client, Playwright & a11y suite | **Implemented** | PHASE-01            |
| Database schema (24 models), migrations, seed, Auth (M1)                                                                                | **Implemented** | PHASE-02            |
| First live ball delivery & native WebSocket (M2/M3)                                                                                     | **Implemented** | PHASE-03            |
| Full cricket engine & continuous demo (M2)                                                                                              | **Implemented** | PHASE-04            |
| Two WebSocket hubs & ordered replay (G1/M3)                                                                                             | **Implemented** | PHASE-05            |
| Complete Match Centre, Scorecard & Factual Commentary (M2/M7)                                                                           | **Implemented** | PHASE-06            |
| Predictions & leaderboard (M4)                                                                                                          | **Implemented** | PHASE-07            |
| Chat & moderation (M5)                                                                                                                  | **Implemented** | PHASE-09            |
| AI commentary, summaries, Ask (M6/G2)                                                                                                   | **Implemented** | PHASE-10 / PHASE-11 |
| Push (B1), Offline PWA (B2), Voice Ask (B3)                                                                                             | **Implemented** | PHASE-11 / PHASE-12 |

Test logins for local development only - isolated sandbox fan accounts seeded automatically when `NODE_ENV !== "production"` (they do not exist on the live site; on the live site, sign up fresh):

- `fan01@krikbuzz.test` / `KrikbuzzFan01!Demo`
- `fan02@krikbuzz.test` / `KrikbuzzFan02!Demo`
- `fan03@krikbuzz.test` / `KrikbuzzFan03!Demo`

Administrator accounts are provisioned privately via `npm run admin:create` (never published or seeded). See [DATABASE.md](./docs/setup/DATABASE.md), [AUTHENTICATION.md](./docs/setup/AUTHENTICATION.md), and [ADMIN_PROVISIONING.md](./docs/setup/ADMIN_PROVISIONING.md).

---

## AI Usage Log

| Date                     | Tool / Model                           | Task                                                                                                                                                                                                                                                                                                                                                       | Review & Verification                                                                                                                                                                                      |
| ------------------------ | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-23               | Antigravity (Google DeepMind)          | PHASE-00 scaffolding: monorepo, shared packages, Next.js shell, NestJS health/readiness API, idle simulator/worker/relay, Dockerfiles, Compose, Nginx, scripts, tests, CI, docs                                                                                                                                                                            | Verified via lint, format, typecheck, unit/contract tests, builds, Docker modes, persistence checks, and GitHub CI run `51325191618`                                                                       |
| 2026-12-23               | Antigravity (Google DeepMind)          | PHASE-01 foundations: `@krikbuzz/contracts` schemas, `@krikbuzz/ui` `DESIGN.md` V2.0 tokens/primitives/cricket UI, API Zod validation/error tracing, typed frontend API client & stores, `/dev/*` previews, Vitest/Playwright/axe-core tests, expanded CI, ADRs & guides                                                                                   | Verified via `test:phase01`, `verify:contracts`, `verify:design`, Playwright E2E + axe-core, multi-viewport screenshots, prod preview exclusion, and GitHub Actions CI                                     |
| 2026-12-24               | Antigravity (Google DeepMind)          | PHASE-02 database & auth: `@krikbuzz/database` (Prisma 6.19.0, 24 models, supplemental SQL, seed), NestJS auth/RBAC/rate-limit, Next.js `/login`, `/signup`, `/profile`, Docker `migrate` service, `db:*`/`admin:*` CLIs, CI, ADRs & report                                                                                                                | Verified via `test:phase02` (migrations, constraints, DB, auth, roles, sessions, components), `verify:phase02`, Playwright E2E (`http://localhost:8080`), and GitHub Actions CI                            |
| 2026-12-24               | Antigravity (Google DeepMind)          | PHASE-03 & PHASE-04 live delivery pipeline & full T20 engine: `@krikbuzz/cricket-engine` (PRNG, extras, free hits, dismissals, 4-over quotas, chase & cycle rollover), `DeliveryWriterService`, due-time simulator, Redis relay, native `/ws` Hub A, match/scorecard REST APIs, live `apps/web` scoreboard, tests, benchmark, 50-client WS baseline & docs | Verified via `test:phase03`, `test:phase04` (64/64 tests), `verify:phase04` (`simulator:benchmark` 1,000 matches in 185ms, `test:ws:50` 500/500 receipts), Playwright E2E (`12/12`), and GitHub Actions CI |
| 2026-12-24               | Antigravity (Google DeepMind)          | PHASE-05 & PHASE-06 distributed realtime & complete match centre: `api-b` + Nginx load balancing, primary DB watermark polling, backpressure, IndexedDB checkpoints, `/cycles` & `/commentary` APIs, `/matches`, `/matches/[id]`, `/scorecard`, `/commentary` routes, E2E/visual/a11y verification & docs                                                  | Verified via `test:phase05` (11/11), `verify:phase05` (50-client dual-hub 500/500 receipts, max 77ms), `test:phase06` (20/20), `verify:phase06` (Playwright + `axe-core`), and GitHub Actions CI           |
| 2026-12-25               | Muse / Codex / Antigravity (AI agents) | PHASE-07 to PHASE-14: predictions/leaderboard, deployment readiness, fan chat/moderation, AI commentary/summaries/Ask, push/PWA/voice, admin, localization/accessibility features                                                                                                                                                                          | Verified via phase test suites, Playwright/axe-core and GitHub Actions CI on each push; known gaps recorded in `docs/KNOWN_LIMITATIONS.md`, never marked PASS without evidence                             |
| 2026-12-26 to 2026-12-27 | Muse (AI agents)                       | PHASE-15 to PHASE-17: integration/hardening, public 50-client measurement, AWS deployment, final verification, documentation and submission package                                                                                                                                                                                                        | Verified via 510-case inventory (481 PASS / 3 FAIL / 7 PARTIAL / 6 NOT RUN / 13 BLOCKED), public WebSocket run, live endpoint checks and CI; blocked device/browser items left BLOCKED, not staged         |

---

## Known Limitations (final, 27 December 2026)

- Full list: `docs/KNOWN_LIMITATIONS.md`. Headlines: simulated data only;
  Gemini/Groq free-tier quota exhaustion on 27 Dec made AI commentary
  fallback-heavy (deterministic factual lines, scoring never blocked);
  moderation does not yet block spam/link or identical-repeat messages;
  Ask direct current-batter/bowler and last-6-balls questions still fail and a future final-score question is not refused; push/PWA/voice are
  implemented but physical-device proof is BLOCKED pending a real device;
  both WebSocket hubs share one AWS host, so cross-host availability is
  not proven; 100,000-fan figures are estimates, not a tested claim.

---

## Final status - 27 December 2026 (PHASE-17)

- Live demo (simulated India vs Australia T20, labelled as such):
  https://krikbuzz.arrry.in · API https://krikbuzz.arrry.in/api ·
  WebSocket `wss://krikbuzz.arrry.in/ws?matchId=demo&since=<seq>`
- Public realtime measurement PASS on `33f9b54`: 50 clients, 600 s,
  25/25 hub split, 12000/12000 receipts, zero missing/duplicate/
  reversed/foreign, latency upper-bound max 693.62 ms, cross-hub
  reconnect both directions PASS. Release verdict BLOCKED pending
  signed-out browser evidence and a human release decision.
- 510 test inventory final: 481 PASS / 3 FAIL / 7 PARTIAL / 6 NOT RUN /
  13 BLOCKED (`docs/reports/PHASE-17-TEST-INVENTORY.md`).
- AI: Gemini `gemini-3.5-flash-lite` commentary proven, then free-tier
  quota 429 made cycles fallback-heavy; Groq `openai/gpt-oss-20b`
  fallback with deterministic local moderation rules last. Summaries
  26/26 ready with exactly three highlights. Ask answers only from the
  saved ledger and refuses unsupported facts (known gaps in
  `docs/KNOWN_LIMITATIONS.md`).
- Bonuses B1 push / B2 offline PWA / B3 voice are implemented; physical
  device proof is BLOCKED pending a real device.
- Deployment: one AWS EC2 host (ap-south-1, m7i-flex.large), Docker
  Compose, Caddy HTTPS - `docs/AWS_DEPLOYMENT.md`. Backup/rollback:
  `docs/BACKUP_AND_RESTORE.md`. Submission package, demo script and
  browser checklist: `docs/HACKATHON_SUBMISSION.md`.
- 100,000-fan figures in `ARCHITECTURE.md` are scaling estimates, not a
  tested claim.
