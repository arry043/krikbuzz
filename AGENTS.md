# Krikbuzz Live — Repository instructions

Applies to Codex, Antigravity, Claude and human contributors across this repository. Keep this file at the repository root beside the nine specifications. If a tool does not automatically load AGENTS.md, include it explicitly in that tool’s task context.

**Submission deadline** — 27 December 2026 at 18:00 IST, working assumption. Target handoff at 17:00 IST. The objective is full coverage of the 100 core points and all 30 available bonus points. Only the evaluator awards marks.

## 1. Start each task here

1. Read the assignment, relevant specifications below, existing code, package scripts and any more specific directory instructions. Check `git status --short --branch`, `git diff --stat` and `git log -5 --oneline` if history exists. Preserve unrelated work.
2. Identify the affected requirement, public contract, owned paths and test IDs. For a defect, reproduce it and add a regression test. For a new feature, start with the observable acceptance condition.
3. Make the smallest complete change across the necessary layers. Run focused checks, review the actual diff and report evidence. Continue through the assigned scope without pausing for routine implementation choices.
4. Before handing off, document schema, configuration, API or operational changes in the same change set. Record any unresolved dependency with its impact and the next concrete action.

| Decision | Authoritative project reference |
|---|---|
| Scope, permissions, scoring and priorities | [PRD.md](./PRD.md) |
| Service ownership, sequencing, recovery and trade-offs | [ARCHITECTURE.md](./ARCHITECTURE.md) |
| Prisma models, supplemental SQL, migrations and transactions | [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) |
| HTTP, WebSocket, error and event shapes | [API_CONTRACT.md](./API_CONTRACT.md) |
| Visual design system, colors, typography and component tokens | [DESIGN.md](./DESIGN.md) |
| Routes, responsive states, accessibility and motion | [UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md) |
| Test IDs, expected outcomes and release gates | [TESTING_STRATEGY.md](./TESTING_STRATEGY.md) |
| Phase-by-phase build order and exit criteria | [IMPLEMENTATION.md](./IMPLEMENTATION.md) |

The original evaluator brief and explicit owner decisions govern project requirements. For internal discrepancies use the relevant domain reference above, preserve existing public compatibility and document the resolution. If required external tool names appear in the evaluation portal, copy them verbatim into contracts and tests. No separate tool-name list was provided with these specifications. Do not invent one.

## 2. Coordinate changes across tools

Suggested ownership when all three tools are active. A sole contributor can cover every area. Assign work explicitly and record ownership in the issue or handoff.

| Contributor | Primary scope | Deliverable |
|---|---|---|
| Codex | Integration, shared contracts, database, engine, simulator, API and hubs | A working vertical slice and migrations |
| Antigravity | Web, UI components, responsive behavior, PWA and browser journeys | Live screens against shared types and device evidence |
| Claude | AI adapters, workers, independent contract and resilience tests, review | Grounding evidence, recovery tests and review findings |

Use separate branches or worktrees for simultaneous changes. Assign a single editor for shared schemas, migrations, lockfile, root scripts and deployment configuration at any given time. Agree on wire examples before splitting work. Merge shared types first, then consumers. Check the full integrated build. Never overwrite another contributor’s changes to resolve an overlap. Coordinate the overlapping hunk and continue independent work.

## 3. Build order and five-day delivery

| Date in IST | Implementation | Exit evidence |
|---|---|---|
| 23 Dec | Repository safeguards, six specs, pnpm workspace, CI, shared DTOs, PostgreSQL and Redis, seed, auth and first delivery | Clean startup, health, persisted demo ball and native socket receipt |
| 24 Dec | Pure cricket engine, continuous simulator, two hubs, recovery, scorecard, predictions and ranking | Seeded replay, concurrent pick tests and early deployed 50-client run |
| 25 Dec | Chat, moderation, Ask, commentary, summaries, voice, push and offline support | Two-browser flow, real model evidence and first device checks |
| 26 Dec | Integrate remaining screens, admin, extras and deployment. Exercise faults, accessibility and performance. | Release candidate SHA, measured reports, remaining gaps and walkthrough rehearsal |
| 27 Dec | Freeze features by noon, rerun gates by 14:00, finalize evidence by 16:00 and target submission by 17:00 | Signed-out links, reviewed documentation, final SHA and submission receipt when authorized |

Make genuine, reviewed public commits on each of the five dates when authorized for the repository. Preserve timestamps and visible history. Do not fabricate activity, backdate commits or squash away the five-day record. If a day is missed, record the gap honestly. A document saved outside Git is not a commit.

If time tightens, preserve M1–M7, G1–G2 and B1–B3. Defer unfinished X features first and list them in README. Never ship a fake control, hardcoded score or staged test result.

## 4. Code and repository conventions

- Use strict TypeScript, pnpm workspaces and Turborepo. Commit one lockfile and pin the runtime and package manager. Prefer existing dependencies. Validate external input at runtime and narrow unknown values. Never suppress errors globally to pass CI.
- Keep presentation in `apps/web`, HTTP and native ws in `apps/api`, scheduling in `apps/simulator` and relay plus background jobs in `apps/worker`. Keep business rules out of controllers and React components.
- Put DTOs and event discriminators in `packages/contracts`, pure scoring in `packages/cricket-engine`, persistence in `packages/database`, provider adapters in `packages/ai` and fan-out in `packages/realtime`. Reuse shared Redis, UI, configuration and redacted logging packages.
- Persist UTC instants and integer counters. Compute rates from raw values. Use stable IDs for joins. Map cycle UUID to the public per-match cycle number. Convert bigint to JSON only after safe-range validation.
- Keep one Prisma migration history. Pin Prisma and client to 6.19.0 for the documented schema. Include the PostgreSQL supplement from DATABASE_SCHEMA.md in the initial migration. Test from an empty DB and seed twice. Review generated SQL for removed checks, triggers and partial indexes. Never edit a migration already applied to a shared database.
- Use deterministic fixtures and injectable clocks for tests. Keep fake provider modes, accelerated timers and fault injection out of production. No real secrets in code, fixtures, screenshots, build output or logs.

## 5. Non-negotiable behavior

### Compatibility and access

Keep these public method/path pairs exact. No prefix change, trailing redirect, global response envelope, browser challenge or Socket.IO protocol.

| Method | Endpoint | Access | Success |
|---|---|---|---|
| GET | `/api/health` | Public | 200 exact health object |
| POST | `/api/auth/signup` | Public | 201 session |
| POST | `/api/auth/login` | Public | 200 session |
| GET | `/api/matches` | Public | 200 matches |
| GET | `/api/matches/:id/balls?since=<seq>` | Public | 200 complete ordered range |
| WS | `/ws?matchId=<id>&since=<seq>` | Public | 101 then JSON frames |
| POST | `/api/matches/:id/predictions` | Bearer | 201 prediction |
| GET | `/api/matches/:id/leaderboard` | Public | 200 standings |
| POST | `/api/matches/:id/chat` | Bearer | 201 approved message |
| POST | `/api/matches/:id/ask` | Public, metered | 200 answer or refusal |
| POST | `/api/matches/:id/simulate` | Admin Bearer | 200 committed Ball |

Health returns exactly `{"status":"ok"}`. Public signup creates only fans. Hash passwords with Argon2id, rotate refresh sessions, validate Bearer tokens and enforce roles server-side. A missing token on simulate returns 401, a fan gets 403 and an admin advances one attempt. Protect private reads and close off privilege changes through profile updates.

### Scoring, distribution and recovery

- Keep `demo` running without viewers. Target 2.5 seconds per attempt and no normal gap over 3 seconds through innings and cycle boundaries. Count wides and no-balls in runs and seq, never in legal overs. Test the 145/4 at 15.5 → wide → six → 152/4 at 16.0 fixture.
- Under the match-state lock, recheck due time and allocate last_seq + 1. Commit immutable ball, state, window, settlement and outbox atomically. Use the same writer for admin advances. Never reset seq across loops or wait on an external service inside the transaction.
- PostgreSQL owns history. Publish committed events through Redis to both hubs. Each ball is a native JSON frame with type ball and an increasing integer seq. Every connected fan must receive it in under one second.
- Subscribe and buffer before capturing the high watermark. Replay every seq strictly greater than since through that watermark. Drain buffered records in order, fill gaps from storage and deduplicate. Only a ball advances the client cursor. Save the applied score and cursor together. Never silently truncate REST history.

### Competition and community

- Serialize submissions and the first delivery using the same lock order. Enforce one pick per fan, cycle, innings and over. Lock on the first attempt even if illegal. Score `0-5`, `6-10`, `11+` using 10 for exact, 3 adjacent and 0 opposite. Include extras. Void incomplete overs. Settle pending rows once and publish ranks after commit.
- Count five chat attempts in a rolling ten-second window per user and match across both hubs. Sixth returns 429. Moderate before public persistence or broadcast. Confirmed abuse returns 422. Fail closed with 503 if moderation is unavailable. Prevent duplicate echoes by message ID.

### AI, browser and bonus features

- Queue commentary for every ball using only its stored facts. Merge by ballSeq. Pending templates do not count as validated AI output. At innings close attach exactly three evidence-linked highlights to the original innings.
- Ask maps intent to allowlisted statistical functions. Validate scope, use one consistent snapshot and render numbers from verified results. Refuse unsupported facts. No model-written SQL or private credentials in prompts.
- Use one connection per active match view. Preserve drafts, focus, reading position and stale score indicators. Check keyboard, screen reader, reduced motion and mobile widths. Keep incognito viewing independent of permissions.
- Verify B1 real background wicket push, B2 installed offline cold start with saved timestamp and catch-up, and B3 spoken question with editable transcript. Text fallback alone does not prove voice support.
- Before enabling historical links, admin diagnostics or all-time analytics, resolve the supporting API gaps listed in UI_UX_SPECIFICATION.md. Do not invent successful responses in the UI.

## 6. Verification contract

The following are target root commands for the scaffold. Inspect package scripts first. Wire missing commands during bootstrap or use a documented equivalent and report the exact invocation. A missing command is an unverified check.

```sh
pnpm install --frozen-lockfile
docker compose up -d postgres redis
pnpm --dir packages/database exec prisma validate
pnpm --dir packages/database exec prisma generate
pnpm --dir packages/database exec prisma migrate deploy
pnpm db:seed
pnpm db:seed
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm test:contract
pnpm build
pnpm test:e2e
git diff --check
git diff --cached --check
```

Create the initial lockfile with a normal install before using frozen installs. Run database commands against a verified disposable local or CI target. Wait for dependencies to be healthy. Provide isolated test services or start the built application before end-to-end checks. Never reset a shared database. Use authorized release procedures for live migrations.

| Change | Minimum focused checks |
|---|---|
| Auth or wire DTO | AUTH, ROLE, API including unknown fields, raw upgrade and negative roles |
| Engine or persistence | ENG, SIM, fresh migration, rollback, loop and projection rebuild |
| Socket, proxy or relay | WS, REC with both hubs, replay overlap and slow consumer |
| Predictions or rankings | PICK, RANK with two independent database sessions and settlement retry |
| Chat or moderation | CHAT, MOD with shared throttle, provider outage and both hubs |
| Models or workers | ASK, AI with seeded evidence plus separate live provider smoke test |
| Browser or service worker | UX, PUSH, PWA with real devices and denied permissions |

Use all 510 planned IDs from TESTING_STRATEGY.md for traceability. Mark each PASS, FAIL, BLOCKED or NOT RUN. A catalogue entry is not an executed test. Preserve failure evidence and identify mock, embedded, local, device and deployed results separately.

**Public release gate.** Use 50 independent clients over the live URL for ten minutes, verify both hubs and record start and end watermarks S and E. Compare raw deliveries with persisted history. Require 50 × (E − S) unique expected pairs, zero missing, duplicate or reversed deliveries and every clock-adjusted latency upper bound below 1,000 ms. Report p50, p95, p99, maximum, clock uncertainty and SHA. Test disconnect replay separately. Run heavier load and fault injection only in appropriate controlled environments.

## 7. Security, release and handoff

Before the first public push, ignore private env files, keys, dumps and traces. Keep .env.example limited to placeholders. Inspect staged changes and scan full Git history and artifacts for credentials. If exposed, revoke or rotate immediately, coordinate remediation and verify again. Keep administrator credentials private. Use deliberately public, isolated fan test accounts for README login instructions.

Verify the public repository and live origin signed out, including a deep-link reload. The proposed host is krikbuzz.arrry.in until verified. Check T1–T10 against the deployed SHA. README must include clean setup, env configuration, test logins, links, feature status, limitations and actual AI usage. Record date, tool, task, files, human review and verification. Keep architecture diagrams, model and trade-offs aligned with the deployed system. Rehearse reconnect, hallucination prevention and the 100,000-fan scaling discussion. Distinguish projections from measured capacity.

End each handoff with the following information.

- Scope completed and changed paths.
- Tests run, case IDs, results, environment and evidence locations.
- Migration, configuration and deployment impact.
- Outstanding risks, blockers and next action.
- Commit SHA, push and deployment status only when verified.
