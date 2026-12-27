# Changelog

All notable changes to Krikbuzz Live are documented in this file.

## 2026-12-27 · Phase 17 final verification, AWS deployment and submission prep

### Added

- Deployed the production Docker Compose stack to AWS EC2 (ap-south-1,
  Mumbai, m7i-flex.large) behind Caddy HTTPS at https://krikbuzz.arrry.in
  with Cloudflare DNS-only record, restricted SSH and internal-only
  PostgreSQL/Redis/API/proxy ports. See `docs/AWS_DEPLOYMENT.md`
  (public identifiers redacted).
- Public 50-client 600-second WebSocket measurement PASS on `33f9b54`
  (25/25 hubs, 12000/12000 receipts, zero missing/duplicate/reversed/
  foreign, latency upper-bound max 693.62 ms, cross-hub reconnect both
  directions PASS). Release verdict BLOCKED pending signed-out browser
  evidence and a human release decision.
- Phase-17 test inventory reconciliation (510 IDs: 481 PASS / 3 FAIL /
  7 PARTIAL / 6 NOT RUN / 13 BLOCKED), final acceptance report,
  deployment evidence and capacity note, known limitations, and the
  hackathon submission package with demo script and browser checklist.

### Fixed

- AI model defaults updated to `gemini-3.5-flash-lite` and
  `openai/gpt-oss-20b` with Compose env passthrough; moderation
  local-rules fallback passed through Compose; Groq structured
  commentary reasoning budget (`reasoning_effort: low`).
- Web session rotation defect: authenticated calls (chat, predictions,
  notifications, admin, ask) now refresh-and-retry once on a
  rotated-session 401, and refresh is serialized across tabs with a
  Web Lock. Regression tests added; CI green.

### Known limitations at release

- Gemini free-tier quota exhaustion (429) made commentary
  fallback-heavy; deterministic factual lines stayed correct.
- Moderation spam/link and identical-repeat messages are not blocked.
  Ask has no current-batters or last-6-balls intent and did not refuse
  a future final-score question.
- Push (B1), installed PWA cold-open (B2), physical voice Ask (B3) and
  screen-reader pass: BLOCKED pending physical-device verification.
  Screenshots and demo recording not captured yet; script ready.

## 2026-12-27 · Phase 15 integration and Phase 16 local rehearsal

- Retry transient wicket push failures through BullMQ and exclude terminal recipients on retry.
- Reject historical World Cup and future score requests before provider classification. Apply no-store to protected requests including denied requests.
- Production moderation uses verified provider verdicts with a deterministic local-rules fallback (`MODERATION_ALLOW_LOCAL_RULES=true` in production) so clean chat survives provider outage; abuse rules still block.
- Added replay overlap, backpressure and negative measurement tests. The public scripts now require signed deployment metadata and private primary access. See the [operator runbook](docs/PRODUCTION_DEPLOYMENT.md) and [release evidence](docs/reports/PHASE-15-16-CHECKPOINT.md).

## [0.14.0] — 2026-12-26 (PHASE-14)

### Added

- Implemented unified `/settings` and `/settings/notifications` with English/Hindi (`hi` Devanagari) localization (`X9`), global keyboard shortcuts (`L`, `S`, `A`, `?`, `Escape`), Data Saver mode (`X10`), and Fan Connection Diagnostics (`X11`).
- Implemented server-enforced Admin Console (`/admin`, `/admin/matches`, `/admin/simulator`, `/admin/moderation`, `/admin/users`, `/admin/system`), `CHAT_RESTRICTED` enforcement in `ChatService`, idempotent audited single-step simulator control, and live PostgreSQL/Redis/outbox/push operator diagnostics.
- Added `apps/api/src/modules/admin/tests/admin-authorization.test.ts`, `apps/web/tests/unit/i18n.test.ts`, `tests/e2e/routes-23.e2e.spec.ts`, and [PHASE-14-REPORT.md](./docs/reports/PHASE-14-REPORT.md).

## [0.13.0] — 2026-12-26 (PHASE-13)

### Added

- Implemented pure deterministic cricket analytics in `@krikbuzz/cricket-engine` (`computeManhattan`, `computeWorm`, `computeRunRateSeries`, `computeScoringDistribution`, `computeWagonWheel`, `computeRollingMomentum`, `selectVerifiedTurningPoint`).
- Implemented sequence-bounded historical snapshot reconstruction & attempt-level replay (`GET /api/matches/:id/history`, `/snapshot`, `/insights`) in `@krikbuzz/database` and `@krikbuzz/api`.
- Built `/matches/[id]/insights` with delivery-attempt scrubber, accessible chart tables, `?cycle=&seq=` historical snapshot deep links in `LiveMatchView`, independent live cursor preservation, and `ShareSnapshotButton` (`X8`).
- Added `packages/cricket-engine/tests/analytics.test.ts`, `tests/e2e/insights-replay.e2e.spec.ts`, and [PHASE-13-REPORT.md](./docs/reports/PHASE-13-REPORT.md).

## [0.12.0] — 2026-12-26 (PHASE-12)

### Added

- Completed `manifest.webmanifest`, generated PNG icons (`192x192`, `512x512`, maskable `512x512`, `apple-touch-icon.png`), coordinated `/sw.js` service worker, `usePwa()`, `InstallAppButton`, and `/offline` fallback route (`B2`).
- Implemented SSRF-safe Web Push subscriptions, durable `push` outbox wicket events, isolated BullMQ `krikbuzz_<env>_push-wickets` worker with `(subscription_id, ball_id)` deduplication and `404`/`410` expiry cleanup (`B1`).
- Added `packages/database/tests/integration/push.test.ts`, `tests/e2e/pwa-offline.e2e.spec.ts`, and [PHASE-12-REPORT.md](./docs/reports/PHASE-12-REPORT.md).

## [0.11.0] — 2026-12-25 (PHASE-11)

### Added

- Implemented grounded Ask the Match (`AskIntentExtractor` with injection protection & English/Hindi deterministic fallback, `RepeatableRead` snapshot execution in `@krikbuzz/database`, tie-aware `getTopScorers`/`getTopWicketTakers`/`getChaseEquation`, private `AskHistory`, and shared Redis `AskRateLimitService`).
- Built `/matches/[id]/ask` in `@krikbuzz/web` with contextual suggestions, Hindi support, source-sequence evidence display, and optional Voice Ask the Match (`useVoiceAsk`, `en-IN`/`hi-IN` Web Speech API, cricket-aware `speechSynthesis` formatting, and full text fallback).
- Added `packages/ai/tests/ask-intent.test.ts`, `apps/api/src/modules/ask/tests/ask-oracle.test.ts`, `apps/web/tests/unit/voice.test.ts`, `tests/e2e/ask-voice.e2e.spec.ts`, `verify:phase11`, [ADR-021](./docs/decisions/ADR-021-ASK-THE-MATCH-VOICE.md), and [PHASE-11-REPORT.md](./docs/reports/PHASE-11-REPORT.md).

## [0.10.0] — 2026-12-25 (PHASE-10)

### Added

- Implemented isolated BullMQ AI queues (`ai-commentary`, `ai-innings-summary`) and durable `ai` outbox dispatch/reconciliation in `@krikbuzz/worker` and `@krikbuzz/database`.
- Implemented `CommentaryGeneratorService` + `validateCommentaryOutput`, `InningsSummaryGeneratorService` + `validateInningsSummaryOutput` (enforcing exactly 3 distinct evidence-linked highlights), and Redis-backed `AiBudgetService` in `@krikbuzz/ai`.
- Added `GET /api/matches/:id/innings/:innings/summary`, `GET /api/matches/:id/innings/:innings/highlights`, `GET /api/ai/diagnostics`, live `commentary`/`innings_summary` WebSocket updates, and `InningsSummaryCard`.
- Added `packages/ai/tests/commentary-summary.test.ts`, `packages/database/tests/integration/ai-reconciliation.test.ts`, `verify:phase10`, [ADR-019](./docs/decisions/ADR-019-AI-COMMENTARY-GROUNDING.md)–[ADR-020](./docs/decisions/ADR-020-INNINGS-SUMMARIES.md), and [PHASE-10-REPORT.md](./docs/reports/PHASE-10-REPORT.md).

## [0.9.0] — 2026-12-25 (PHASE-09)

### Added

- Implemented `@krikbuzz/ai` with `GeminiProvider`, `GroqProvider`, `CircuitBreaker`, `ConcurrencyLimiter`, `withRetry`, `normalizeModerationText`, and multilingual English/Hindi/Hinglish `ModerationService` (fail-closed `503 MODERATION_UNAVAILABLE`).
- Implemented Redis Lua sliding-window chat rate limiting (`5` attempts / `10s` per `matchId:userId` across `api-a` and `api-b`), `POST/GET/DELETE /api/matches/:id/chat`, `POST /api/matches/:id/chat/:messageId/report`, and atomic `chat` / `chat_removed` outbox events.
- Built `/matches/[id]/chat` in `@krikbuzz/web` with emoji picker, Enter/Shift+Enter + IME guard, unread jump-to-latest pill, `422`/`429`/`503` banners, and report/admin-remove actions.
- Added `packages/ai/tests/moderation.test.ts`, `apps/api/src/modules/chat/tests/chat-distributed.test.ts`, `tests/e2e/chat.e2e.spec.ts`, `tests/load/mixed-realtime.mjs`, `verify:phase09`, [ADR-016](./docs/decisions/ADR-016-AI-PROVIDER-RESILIENCE.md)–[ADR-018](./docs/decisions/ADR-018-MULTILINGUAL-MODERATION.md), and [PHASE-09-REPORT.md](./docs/reports/PHASE-09-REPORT.md).

## [0.8.0] — 2026-12-25 (PHASE-08)

### Added

- Added production Docker Compose topology (`infrastructure/production/compose.prod.yaml`), Nginx load-balancer config (`infrastructure/production/nginx/prod.conf`), and `infrastructure/production/env.production.example`.
- Added `scripts/deployment/{deploy-cli.mjs,backup-cli.mjs}` (`deploy:check`, `deploy:validate`, `deploy:smoke`, `deploy:rollback`, `db:backup`, `db:backup:verify`, `db:restore:check`), [PRODUCTION_DEPLOYMENT.md](./docs/PRODUCTION_DEPLOYMENT.md), [DNS_AND_TLS.md](./docs/DNS_AND_TLS.md), [BACKUP_AND_RESTORE.md](./docs/BACKUP_AND_RESTORE.md), [ADR-015](./docs/decisions/ADR-015-PRODUCTION-DEPLOYMENT.md), and [PHASE-08-REPORT.md](./docs/reports/PHASE-08-REPORT.md) (local readiness verified; external VPS/DNS/TLS deferred).

## [0.7.0] — 2026-12-25 (PHASE-07)

### Added

- Implemented over-prediction scoring (`0-5`, `6-10`, `11+`, `10`/`3`/`0` matrix), accuracy, and achievements in `@krikbuzz/cricket-engine`.
- Implemented atomic `match_state -> over` row locking, first-attempt delivery locking (including wides/no-balls), idempotent over settlement, incomplete-over voiding, cycle/all-time leaderboards, X6 crowd distribution, and X7 personal analytics in `@krikbuzz/database` and `@krikbuzz/api`.
- Built `/matches/[id]/predictions`, `/matches/[id]/leaderboard`, `/profile/predictions`, `/profile/achievements`, and `<PredictionWidget />` in `@krikbuzz/web`.
- Added `packages/cricket-engine/tests/predictions.test.ts`, `packages/database/tests/integration/predictions-race.test.ts`, `apps/api/src/modules/predictions/tests/predictions-api.test.ts`, `tests/e2e/predictions.e2e.spec.ts`, `verify:phase07`, [ADR-013](./docs/decisions/ADR-013-PREDICTION-WINDOW-LOCKING.md)–[ADR-014](./docs/decisions/ADR-014-LEADERBOARD-RANKING.md), and [PHASE-07-REPORT.md](./docs/reports/PHASE-07-REPORT.md).

## [0.6.0] — 2026-12-24 (PHASE-06)

### Added

- Added `GET /api/matches/:id/cycles` and `GET /api/matches/:id/commentary` (with server-side `all`/`wickets`/`boundaries`/`sixes`/`fours`/`extras` filtering and cursor pagination) in `@krikbuzz/database` and `@krikbuzz/api`.
- Built `/matches`, `/matches/[id]`, `/matches/[id]/scorecard`, and `/matches/[id]/commentary` in `@krikbuzz/web` with a shared `MatchLayout` WebSocket subscription, `StickyCompactBar` (`IntersectionObserver`), `ConnectionBanner` with pauseable screen-reader score announcements, semantic batting/bowling/extras/partnership/FoW scorecard views, and over-grouped factual commentary timeline.
- Added `apps/web/tests/components/match-centre.test.tsx`, `tests/e2e/match-centre.e2e.spec.ts`, `verify:phase06`, [ADR-012](./docs/decisions/ADR-012-MATCH-CENTRE-STATE.md), [MATCH_CENTRE.md](./docs/setup/MATCH_CENTRE.md), and [PHASE-06-REPORT.md](./docs/reports/PHASE-06-REPORT.md).

## [0.5.0] — 2026-12-24 (PHASE-05)

### Added

- Added second NestJS API hub (`api-b`) to `compose.yaml` & `compose.dev.yaml` and configured Nginx upstream load balancing (`/api/*` round-robin, `/ws` `least_conn`, no sticky sessions) in `infrastructure/nginx/default.conf`.
- Upgraded `WebsocketService` with bounded replay batches, slow-client backpressure (`1 MiB` buffer close `1013`), Redis reconnect resubscription, `400ms` primary PostgreSQL watermark reconciliation polling, `X-Instance-Id` headers, and admin-only `GET /api/realtime/diagnostics`.
- Implemented atomic IndexedDB coherent checkpoints (`match-checkpoint.ts`) with monotonic `(cycleId, lastSeq)` guard and separated heartbeat transport liveness from ball freshness (`5s` delayed threshold).
- Added two-instance `distributed-realtime.test.ts` (including exact `120..126` cross-instance replay race & missed-publication watermark recovery), `checkpoint.test.ts`, `realtime-cli.mjs`, `verify:phase05`, [ADR-009](./docs/decisions/ADR-009-MULTI-INSTANCE-WEBSOCKET.md)–[ADR-011](./docs/decisions/ADR-011-CLIENT-CHECKPOINTS.md), and [PHASE-05-REPORT.md](./docs/reports/PHASE-05-REPORT.md).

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
