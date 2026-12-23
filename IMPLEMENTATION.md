# Krikbuzz Live — Implementation plan

**23–27 December 2026 · Deadline 27 December, 18:00 IST · Internal submission target 17:00 IST**

Start at **PHASE-00**. Every phase begins unverified. This document assigns work and defines completion criteria. No command, deployment, commit or test result is implied.

Read [AGENTS.md](./AGENTS.md) first. Use [PRD.md](./PRD.md) for scope, [ARCHITECTURE.md](./ARCHITECTURE.md) for service boundaries, [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) for migrations, [API_CONTRACT.md](./API_CONTRACT.md) for wire formats, [UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md) for screens and [TESTING_STRATEGY.md](./TESTING_STRATEGY.md) for verification.

## Delivery sequence

The highest-risk path is a stored ball reaching every connected viewer. Demonstrate that path on day one, exercise it publicly on day two and keep it working while adding AI and fan interactions.

| Date · IST | Phases | End-of-day evidence |
|---|---|---|
| Wed 23 · partial day | 00–03 | Clean Docker boot, CI, authentication and a real stored ball visible in two browsers |
| Thu 24 | 04–08 | Full scoring, reconnect, two hubs, live scorecard, picks, ranks and early public 50-client measurement |
| Fri 25 | 09–12 | Moderated chat, grounded AI, summaries and first device tests of all three bonuses |
| Sat 26 | 13–16 | Integrated release candidate, remaining screens, device evidence, fault recovery and public load report |
| Sun 27 | 17 | Verified public submission, evidence, walkthrough and receipt |

**Parallel work.** Codex owns shared contracts, data, backend and integration. Antigravity can start the responsive shell after 01 and connect it to the first real delivery in 03. Claude can prepare independent test fixtures from 01, provider adapters after 02 and the public measurement harness before 08. These are suggested assignments. A single contributor can follow the numbered order. With multiple contributors, give each a separate branch and one owner for the lockfile, schema, routes and root scripts.

**Handoff rule.** For each phase record status, owner, commit SHA, changed paths, checks run, evidence link and remaining risk in the project tracker. Keep passing work integrated daily. A failed prerequisite blocks dependent integration only. Continue independent work while resolving it. Rehearse time-consuming device, quota and hosting checks early.

## PHASE-00 — Project setup and local Dockerization

**Requires** a local Git working tree, Docker with Compose, Node.js and pnpm. Check the installed versions, select compatible versions for the chosen frameworks and pin them in the repository and CI. On Apple Silicon prefer native multi-architecture images. Keep paid resources out of local bootstrap.

### 00.1 Repository and workspace

- [ ] Inspect the existing tree and Git status. Initialize Git only in a new project. Place all eight Markdown documents at the root. Add a README skeleton, .gitignore, .dockerignore, .env.example, editor settings and a lockfile. Ignore private env files, local volumes, keys, traces, dumps and build outputs before the first commit.
- [ ] Create a pnpm workspace with Turborepo and strict TypeScript. Scaffold apps/web, apps/api, apps/simulator and apps/worker. Create shared packages for contracts, cricket-engine, database, realtime, ai, redis, config, logger and ui. Keep tests, infrastructure, docs and .github/workflows at the root.
- [ ] Build working entry points. Next.js renders the shell. NestJS exposes health. Simulator and worker start in explicit idle mode until handlers exist. Log missing functionality honestly. Add lint, typecheck, build and test scripts as their suites arrive. No placeholder passing tests.
- [ ] Set a single default branch, review the first diff and scan for secrets. When authorized, push genuine setup work to the public repository on 23 December. Confirm signed-out visibility and preserve daily commits through the 27th.

### 00.2 Compose topology

Use a root compose file, named volumes, service DNS and a private network. Suggested ports are local development choices.

| Service | Local access | Startup and persistence |
|---|---|---|
| postgres | 127.0.0.1:5432 | Named data volume, pg_isready health probe, dedicated project database and user |
| redis | 127.0.0.1:6379 | PING probe, named volume, append-only persistence for queues, no eviction of job keys |
| migrate | One-shot, added in 02 | Wait for database health, deploy committed migrations once, seed only in development |
| api-a, api-b | Internal port 4000 on each | Same build, distinct instance IDs. Start A initially and add B in 05. Wait for migration success once schema exists. |
| web | Internal port 3000 | Same-origin browser requests, hot reload in development |
| simulator | No published port | One active scheduler, database readiness and persisted due time |
| relay, worker | No published ports | Two processes from apps/worker with separate start commands. Relay stays independent of model workload. |
| proxy | http://localhost:8080 | Route /api/* and /ws to active APIs and everything else to web. Preserve upgrade headers and query strings. |

- [ ] Prepare development and production Docker targets. Install from the lockfile, separate dependencies from source, run application processes as a non-root user and handle termination signals. Keep host node_modules out of containers. Mount source for local watch mode without replacing container dependencies.
- [ ] Provide env templates for origins, DB and Redis URLs, auth secrets, simulator interval, AI provider settings, VAPID, rate limits and log level. Generate local secrets into ignored files. Inside Compose use postgres and redis as hostnames. Host-side tools use loopback. Never expose internal URLs or private keys in the web bundle.
- [ ] Support a full container path and an infrastructure-only path. Use one at a time. Do not launch a second host simulator accidentally. Add an isolated Compose project and volumes for integration tests. Keep provider mocks visibly local and unavailable in production.

### 00.3 Local runbook to implement

These commands become executable after scaffolding. On initial setup create and review the lockfile before using frozen installs. Populate the ignored environment file before starting services.

```sh
git status --short --branch
docker version
docker compose version
node --version
pnpm --version
pnpm install --frozen-lockfile
docker compose config --quiet
docker compose up -d --build
docker compose ps
curl -fsS http://localhost:8080/api/health
docker compose logs --tail=60 api-a web
docker compose down
```

For host development after stopping the full stack, use `docker compose up -d postgres redis`, wait for both probes, then use the host environment and `pnpm dev`. From 02 onward run migrations and seed first. Document both modes in README. Ordinary shutdown preserves volumes.

**Exit** — Fresh checkout boots from instructions. Proxy serves the shell and exactly `{"status":"ok"}`. Restart preserves a disposable database record. Logs contain no secrets. No paid provider is needed to check basic startup.

## PHASE-01 — Contracts, design foundations and CI

**Depends on 00.** Freeze all 11 required method/path pairs, error codes, validators, Bearer headers and event discriminators in packages/contracts. Reuse the same Ball schema for HTTP, simulation and WebSocket. Build fixture-based contract tests first. Check any separate evaluator tool-name list before freezing integrations.

Create design tokens, fonts, responsive navigation, error boundaries, skeletons, empty states and accessible form primitives. Prepare Storybook or a development-only component preview if useful. Establish CI for locked install, lint, typecheck, build, available tests and secret checks. Add request IDs and redacted structured logging.

**Exit** — Validate examples and invalid payloads. Confirm CI fails on a broken contract. Inventory DNS access, always-on hosting budget, model quotas, push keys and supported test devices. Do not wait until deployment to discover an unavailable dependency.

## PHASE-02 — Database, seed and authentication

**Depends on 01.** Materialize all 24 models and the required supplemental SQL. Pin Prisma and client to 6.19.0. Generate the initial migration in a disposable environment, append the supplement before applying, review and commit together. Add the Compose migration job and use the following checks on a clean test database.

```sh
pnpm --dir packages/database exec prisma validate
pnpm --dir packages/database exec prisma generate
pnpm --dir packages/database exec prisma migrate deploy
pnpm db:seed
pnpm db:seed
```

Seed two rosters, demo, cycle 1, innings 1, open over 1 and lastSeq 0. Add isolated fan fixtures and private admin provisioning. Implement signup, login, refresh rotation, logout, profile, auth throttling and server role guards. Connect login and signup forms with safe return paths.

**Exit** — AUTH and ROLE checks for available routes pass. Seed twice without reset. Inspect composite references, uniqueness and ball immutability. Guest and fan cannot invoke protected admin operations.

## PHASE-03 — First live delivery from database to browser

**Depends on 02.** Implement a narrow scoring path using real persisted legal deliveries. Add due-time locking, transactionally stored score and outbox, Redis relay, hub A and native socket. Expose matches, snapshot, full since history and admin simulate. Connect the home score, latest attempt and connection status. Keep incomplete simulation explicitly in development until 04.

**Exit** — Two incognito windows receive the same increasing seq and agree with REST. Admin step produces one committed attempt. Restart resumes without reset. Record a short trace including creation and receipt times.

## PHASE-04 — Cricket engine and continuous demo

**Depends on 03.** Complete seeded T20 outcomes, extras, strike, free hits, dismissal eligibility, bowler limits, batting and bowling projections, partnerships, target, tie, victory, innings close and cycle rollover. Update score, delivery, due time and outbox atomically. Schedule every 2.5 seconds independently of viewers. Preserve history and continue seq across loops.

**Exit** — ENG and SIM. Replay two cycles and compare projections. Verify 145/4 at 15.5 plus a wide and six becomes 152/4 at 16.0. No normal gap exceeds three seconds. Exercise simultaneous writers and rollback.

## PHASE-05 — Two WebSocket hubs, ordered replay and resilience

**Depends on 03.** Start API B behind the proxy. Add shared Redis channels, publishing leases, idempotent delivery, heartbeat, backpressure, primary watermark polling and gap recovery. Subscribe and buffer before reading H. Replay (since, H], flush contiguous buffered deliveries and signal sync_complete. Persist score and applied cursor together. Add jittered reconnect and stale-state banners.

**Exit** — WS and REC baseline. Disconnect after 120, commit 121–125 and buffer 126 during replay. Observe 121–126 once in order on the other hub. Recover a missed publication without waiting for another ball.

## PHASE-06 — Match centre and scorecard

**Depends on 03–05 for integration.** Implement directory, live hub, sticky score, batter and bowler rows, chase panel, illegal-delivery chips, innings selector, complete scorecard, over groups and filterable commentary timeline. Show immediate factual text until AI arrives. Preserve drafts, scroll position and selected innings. Load historical panels independently from the live cursor.

**Exit** — Test phone widths from 320 px, tablet and desktop. Confirm one subscription per match view, no fabricated values, no stale replay celebration and accessible score announcements.

## PHASE-07 — Predictions, rankings and personal results

**Depends on 04–05.** Add open windows, receipt lookup, immutable picks, first-attempt locking, transactional settlement and live rankings. Implement prediction card, history, current and all-time standings, podium and personal rank. Include X6 aggregate distribution after vote or lock and X7 accuracy, streaks and badges. Extend supporting endpoints where required.

**Exit** — PICK and RANK. Race two sessions against a first wide. Test all nine bucket combinations, final legal ball, incomplete over, retry and cycle reset. Two fans see the same standings without refresh.

## PHASE-08 — Early hosted deployment and latency baseline

**Depends on 04–06.** Start infrastructure preparation in 01. Deploy the first integrated version to an authorized always-on environment. Proposed origin is krikbuzz.arrry.in. Verify DNS, TLS, raw WSS upgrades, same-origin routing, backups, migrations, health and readiness. Keep database and Redis private. Confirm traffic reaches both hubs. Separate hosting and AI cost estimates. Avoid buying resources or publishing credentials through setup scripts.

**Exit** — Open signed out, receive consecutive balls and run the initial public 50-client test from 16. Record the maximum delay and missing pairs. Diagnose latency before layering on AI. Retain a known-good image for rollback.

## PHASE-09 — Moderated chat and shared AI adapters

**Depends on 02 and 05.** Provider integration can begin in 02. Add server-only primary and fallback adapters, structured results, timeouts, quotas and purpose-specific metrics. Implement rolling five-attempt limit per fan and match across hubs. Normalize text and moderate before persistence. Add approved chat history, socket echo reconciliation, emoji, unread controls, reports and admin removal. Keep private drafts out of public broadcasts.

**Exit** — CHAT and MOD. Sixth attempt in ten seconds returns 429. Confirmed abuse returns 422 with no public trace. Unavailable moderation returns 503. Test English, Hindi and Hinglish on both hubs.

## PHASE-10 — AI commentary and innings summaries

**Depends on 04, 06 and the adapter from 09.** Add BullMQ consumers for each attempt and completed innings. Validate lines against ball facts, replace pending text by ballSeq, retry invalid results and reconcile missing jobs. Generate a short innings paragraph with exactly three distinct evidence-linked highlights. Keep summaries attached to their original cycle. Budget for approximately 34,560 delivery generations per day at the target cadence.

**Exit** — AI suite. Delay the provider beyond the next delivery and show uninterrupted scoring. Reconcile validated lines against a complete cycle and verify exactly three grounded highlights for each innings.

## PHASE-11 — Ask the Match and voice

**Depends on 04 and the adapter from 09.** Implement typed questions, scope validation, structured intent, approved read-only functions, snapshot evidence, deterministic number rendering and refusal paths. Add suggestions, private answers, retry and source sequence. For B3 add microphone activation, English and Hindi where supported, cancel, editable transcript, spoken response and text fallback.

**Exit** — ASK and voice UX cases. Compare answers against independent fixtures, including ties and cycle changes. Verify a spoken top-scorer question on a supported device. Capture a refusal and a provider outage.

## PHASE-12 — Installable PWA and wicket push

**Depends on 05, 06 and 08.** Start manifest and icon work in 01. For B2 register the versioned worker, cache the public shell and save scorecard, recent commentary, timestamp and cursor atomically. Disable offline writes. For B1 implement opt-in, device subscriptions, VAPID signing, separate push queue, wicket deduplication, click navigation, expiry cleanup and unsubscribe. Use one coordinated service worker for both features.

**Exit** — PWA and PUSH. Cold-open an installed app offline, verify saved score, reconnect without gaps and receive a real background wicket alert. Verify opt-out. Test incognito access separately from permissions.

## PHASE-13 — Insights, historical replay and sharing

**Depends on 04, 06 and 10.** Resolve historical data contracts before exposing controls. Add X1 replay by attempt with live return, X2 Manhattan, worm and run-rate charts, X3 partnerships, fall of wickets and scoring distribution, X4 recorded shot wagon wheel, X5 rolling 12-legal-ball momentum and verified turning point, and X8 public snapshot sharing. Provide accessible tables and explicit partial-over labels.

**Exit** — Reconcile charts against the ledger including extras. Shared links reopen the intended cycle and seq without private state. Historical mode preserves the live cursor and blocks old predictions. Unknown shot direction stays unknown.

## PHASE-14 — Profile, accessibility, administration and diagnostics

**Depends on 07 and 09–12.** Finish profile editing, history, achievements, notification settings, X9 English/Hindi and shortcuts, X10 data saver and X11 fan and operator diagnostics. Add authorized report queue, posting restrictions, account inspection and dependency metrics. Complete admin match inspection and audited single-step control. Update API_CONTRACT.md for extensions without altering required interfaces.

**Exit** — Navigate all 23 planned routes as appropriate for guest, fan and admin. Verify direct URL denial, keyboard focus, restrained motion, delayed feed, permission denial, 200% zoom and screen reader recovery. Hide unfinished actions and report gaps.

## PHASE-15 — Full integration, fault recovery and hardening

**Depends on the integrated candidate.** Run the suite inventory against the intended build. Keep evidence for failures and reruns. Use disposable infrastructure for competing writers, relay crash, Redis outage, API replacement, slow readers, provider failures, backup restoration and migration rehearsal. Test secrets handling, access isolation, payload validation, stale sessions and private cache exclusion. Verify AI spend and queue age during a sustained run.

**Exit** — T1–T2 and T5–T9 reviewed. Each of 510 planned test IDs has a truthful PASS, FAIL, BLOCKED or NOT RUN state. Record unresolved items by severity. Fix release blockers, rerun affected suites and rebuild the candidate.

## PHASE-16 — Public release rehearsal

**Depends on 08 for baseline and 15 for final evidence.** Build an independent raw WebSocket harness under tests/load. Run against the authorized live origin. Do not accelerate the simulator or use local mocks.

1. Establish 50 clients across both hubs. After sync, capture a common start watermark S. Observe ten minutes, capture E and allow time to record late arrivals.
2. Compare raw client frames against persisted deliveries. Expect 50 × (E − S) receipts. Require zero missing, duplicate, foreign or reversed deliveries, no unexpected disconnects and no generation pause above three seconds.
3. Include clock-offset uncertainty in every latency upper bound. Every live receipt must be strictly below 1,000 ms. Record percentiles, maximum, worst pair, region, resource usage and deployed SHA. Repeat uncertain measurements.
4. Test reconnect separately through the other hub. Run extended 100/500-client, reconnect storm and soak tests only on controlled infrastructure. Keep results separate from the evaluator run.
5. Rehearse the walkthrough with a disconnected fan, an evidence-backed answer, a refusal, all three bonuses and a capacity estimate for 100,000 fans. Distinguish measured throughput from estimates.

**Exit** — T3–T4 verified on the public candidate with a signed-out browser and raw socket evidence. Any failure requires diagnosis and a new run. Keep a rollback image and compatible schema.

## PHASE-17 — Final verification and submission

**Depends on 15–16.** Freeze new features by noon on 27 December. Recheck the actual submitted build after any final runtime change.

- [ ] Confirm the public repository opens signed out. Verify genuine commits on 23–27 December. Scan history, tags, screenshots, build outputs and logs. Revoke exposed credentials immediately if found.
- [ ] Clone cleanly and follow README setup. Check .env.example, public sandbox fan logins, private admin procedure, feature matrix, actual AI usage log, architecture diagram, model, trade-offs, API docs and test reports.
- [ ] Verify the incognito live link, fresh signup, native WebSocket, next-over prediction, leaderboard, chat and grounded Ask. Confirm exact external tool identifiers if supplied.
- [ ] Review T1–T10 with deployed SHA, timestamps and evidence. Record any gaps. Keep hosting and quotas active for evaluation.
- [ ] Prepare public URLs, walkthrough recording and submission text. Submit through the authorized channel by 17:00 IST and retain confirmation. If owner action is required, provide the complete package before the deadline and mark submission pending.

**Exit** — The final release is traceable to the tested build. Only a real submission receipt establishes submission.

## Coverage and handoff

| Requirement | Build phases | Evidence |
|---|---|---|
| M1 authentication | 02, 14 | AUTH, ROLE |
| M2 feed and score | 03, 04, 06 | ENG, SIM |
| M3 realtime and G1 two hubs | 03, 05, 08, 16 | WS, REC |
| M4 predictions and rankings | 07 | PICK, RANK |
| M5 moderated chat | 09, 14 | CHAT, MOD |
| M6 AI and G2 summaries | 10, 11 | ASK, AI |
| M7 UX and engineering | 00–17 | API, UX, CI and submission review |
| B1 push and B2 offline | 12 | PUSH, PWA |
| B3 voice | 11 | UX and device recording |
| X1–X11 extras | 07, 13, 14 | Reconciliation, interaction and permission checks |

After each phase, update the working issue with completed tasks, changed files, commit, checks and evidence, blockers and the next unblocked phase. Never treat this plan as an execution log.
