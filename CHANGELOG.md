# Changelog

All notable changes to Krikbuzz Live are documented in this file.

## [0.4.0] — 2026-12-24 (PHASE-04)

### Added

- Expanded `@krikbuzz/cricket-engine` into a complete deterministic T20 scoring & generation engine: seeded `mulberry32` PRNG, realistic outcome weighting, wides/no-balls, free-hit rules, dismissals (`bowled`, `caught`, `lbw`, `run_out`, `stumped`), strike rotation, 4-over bowler quota & rotation, innings transitions, run-chase termination, and automatic cycle rollover (`cycleId` increment with strictly monotonic `seq`).
- Added `GET /api/matches/:id/scorecard`, `GET /api/matches/:id/partnerships`, and `GET /api/matches/:id/statistics` endpoints backed by consistent PostgreSQL snapshot queries.
- Added comprehensive Vitest suites (`engine`, `engine-golden` including the `145/4 at 15.5 -> wide -> six -> 152/4 at 16.0` fixture, `engine-property` over 25 full matches, `simulation` concurrent writers & 2-cycle rollovers, `match-api-ws`), 1,000-match engine benchmark (`npm run simulator:benchmark`), match reconciliation (`npm run db:verify:match`), simulator status (`npm run simulator:status`), and local 50-client WS fan-out baseline (`npm run test:ws:50`).
- Added [SIMULATOR.md](./docs/setup/SIMULATOR.md), [WEBSOCKET.md](./docs/setup/WEBSOCKET.md), [CRICKET_RULES.md](./docs/CRICKET_RULES.md), [ADR-005](./docs/decisions/ADR-005-CRICKET-ENGINE.md) through [ADR-008](./docs/decisions/ADR-008-CONTINUOUS-MATCH-LIFECYCLE.md), and [PHASE-04-REPORT.md](./docs/reports/PHASE-04-REPORT.md).

## [0.3.0] — 2026-12-24 (PHASE-03)

### Added

- Implemented `DeliveryWriterService` and `MatchQueryService` in `@krikbuzz/database` with `match_state` row locking, monotonic `last_seq` allocation, atomic ball/innings/over/stats/outbox persistence, and bounded replay reads.
- Replaced idle `apps/simulator` and `apps/worker` (`relay`) stubs with a real 2.5s due-time scheduler and low-latency Redis outbox relay (`krikbuzz:<env>:match:<id>:events`).
- Implemented native WebSocket `/ws` Hub A (`WebSocketService`), `GET /api/matches`, `GET /api/matches/:id`, `GET /api/matches/:id/balls?since=<seq>`, and full `POST /api/matches/:id/simulate` admin endpoint in `@krikbuzz/api`.
- Built live match frontend integration (`useLiveMatch`, `useLiveMatchStore`, `LiveMatchView`) on `apps/web` `/` with real-time scoreboard updates, over strip, batter/bowler ledgers, and connection state indicators.
- Verified end-to-end delivery trace (`phase-03-delivery-trace.csv`), Playwright live-match E2E tests, and [PHASE-03-REPORT.md](./docs/reports/PHASE-03-REPORT.md).

## [0.2.0] — 2026-12-24 (PHASE-02)

### Added

- Pinned `prisma@6.19.0` and `@prisma/client@6.19.0` in `@krikbuzz/database`, materialized all 24 domain models, and generated initial migration `20261224104951_initial` with the mandatory PostgreSQL supplemental SQL (check constraints, partial unique indexes, composite foreign keys, and `immutable_balls` trigger).
- Implemented `@krikbuzz/database` connection lifecycle, `Argon2id` password utilities, `BigInt` safe conversion, transaction/lock helpers (`lockMatchStateRow`, `lockOverRow`, `enqueueOutboxEvent`), repositories, and idempotent demo seed (`India` vs `Australia`, 22 players, `demo` match, cycle 1, innings 1, open over 1, `last_seq = 0`, 3 isolated dev fan accounts).
- Implemented NestJS `DatabaseModule`, `AuthModule` (`signup`, `login`, `refresh`, `logout`, `me`, `profile`), `UsersModule`, `AccessTokenGuard`, `RolesGuard`, Redis-backed `AuthRateLimitService`, and `MatchesController` `POST /api/matches/:id/simulate` PHASE-02 authorization boundary.
- Integrated Next.js in-memory `useAuthStore`, single-flight refresh & cross-tab sync, `/login`, `/signup`, `/profile`, `AccountMenu`, `UserAvatar`, and `sanitizeReturnPath`.
- Added one-shot `migrate` service (`packages/database/Dockerfile`) to `compose.yaml` & `compose.dev.yaml`, root `db:*` and `admin:*` CLI scripts, expanded Vitest/Playwright suites, CI PostgreSQL+Redis jobs, [ADR-003](./docs/decisions/ADR-003-POSTGRESQL-PRISMA.md), [ADR-004](./docs/decisions/ADR-004-AUTHENTICATION-SESSIONS.md), setup guides, and [PHASE-02-REPORT.md](./docs/reports/PHASE-02-REPORT.md).

## [0.1.0] — 2026-12-23 (PHASE-01)

### Added

- Synchronized master specifications (`AGENTS.md`, `PRD.md`) with `DESIGN.md` V2.0 and `UI_UX_SPECIFICATION.md` V2.0; created [ADR-001](./docs/decisions/ADR-001-EDITORIAL-DESIGN-SYSTEM.md) and [ADR-002](./docs/decisions/ADR-002-SHARED-RUNTIME-CONTRACTS.md).
- Implemented full `@krikbuzz/contracts` Zod schemas: primitives, strict cursors, overs notation, error codes/responses, all 11 mandatory + 19 supporting REST interfaces, canonical `BallSchema` with invariants, and all 13 native WebSocket events with safe frame decoder.
- Added `AppApiException`, `ZodValidationPipe`, and `@RequestId()` decorator to `@krikbuzz/api`.
- Implemented `DESIGN.md` V2.0 editorial tokens (`#FAF9F5` paper, `#073C32` pitch green, `#FF9E42` marker, `#B31E33` live red, self-hosted Barlow Condensed, Source Sans 3, Noto Sans Devanagari), original cricket-ball seam `BrandMark`, Radix-backed accessible primitives, layout shell, and cricket UI components in `@krikbuzz/ui`.
- Implemented typed frontend API client (`ApiClientError`, timeouts, `AbortSignal`, runtime Zod validation, `Retry-After`, no mutation retries), TanStack Query keys/provider, Zustand connection/match/preferences stores, typed 23-route registry, editorial home shell, and dev-only `/dev/design-system` & `/dev/match-preview` routes.
- Expanded Vitest projects (`contracts`, `api-client`, `components`, `accessibility`), Playwright E2E + `axe-core` tests, `verify:contracts`, `verify:design`, `test:phase01`, and upgraded GitHub Actions CI.

## [0.0.1] — 2026-12-23 (PHASE-00)

### Added

- Initialized monorepo (`pnpm` workspaces, Turborepo, strict TypeScript, ESLint, Prettier, Husky), Dockerfiles, Compose stacks, Nginx proxy, `GET /api/health` & `/api/health/ready`, Next.js shell, idle simulator/worker/relay, orchestration scripts, initial CI, and documentation.
