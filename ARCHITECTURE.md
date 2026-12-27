# Krikbuzz Live — System architecture

**Design v1.0 · 23 December 2026 · Companion to [PRD.md](./PRD.md)**

Sections 1-12 are the design as built for the 27 December submission; section 13 records the actual deployed topology and trade-offs on AWS, and the
final acceptance report (`docs/reports/FINAL_ACCEPTANCE_REPORT_2026-12-27.md`) records observed results. Budgets and the 100,000-fan figures are design
targets/estimates unless a measured result is cited.

**Core decision.** PostgreSQL assigns each delivery its permanent position in the match. Both WebSocket instances read that same history. Redis distributes fresh events quickly, and a fan can always recover a committed delivery from PostgreSQL. Scoring never waits for an AI response.

## 1. System boundaries

```mermaid
flowchart TD
  Fan["Browser or installed PWA"] --> Edge["TLS proxy at krikbuzz.arrry.in"]
  Edge --> Web["Next.js web"]
  Edge --> A["NestJS API and hub A"]
  Edge --> B["NestJS API and hub B"]
  A <--> PG[("PostgreSQL")]
  B <--> PG
  Sim["Simulator"] --> PG
  PG --> Relay["Outbox relay"]
  Relay --> Bus["Redis Pub/Sub"]
  Bus --> A
  Bus --> B
  Relay --> Q["BullMQ"]
  Q --> Worker["AI and push workers"]
  Worker --> PG
  Worker --> Providers["Model and Web Push providers"]
```

The diagram traces a delivery. Both APIs also access Redis for rate limits and call the model adapters directly for interactive moderation and Ask. The Next.js application serves the UI. Browsers connect directly through the same proxy to either NestJS instance for REST and native WebSocket traffic.

| Component | Responsibilities | Scaling boundary |
|---|---|---|
| `apps/web` | Next.js App Router, accessible mobile panels, TanStack Query snapshots, Zustand live state, service worker and IndexedDB | Stateless web replicas and cacheable static assets |
| `apps/api` × 2 | Express adapter, validation, auth, protected commands, queries, native `ws` sockets and per-match ordering | Each process owns only its local connections |
| `apps/simulator` | Due-time scheduling and seeded generation through the shared scoring transaction | One active writer per match, elected by database lock and due-time check |
| `apps/worker` | Outbox relay, commentary, summaries, notification delivery and reconciliation | Separate relay and consumer processes from one build, independent queue concurrency |
| PostgreSQL + Prisma | Durable state, events, credentials, scoring, evidence and work records | Primary reads for consistency-critical paths, bounded connection pools |
| Redis | Pub/Sub, rolling chat limits and BullMQ | Dedicated key namespaces, separate command and subscriber connections, isolate queue workloads if contention appears |

Shared TypeScript packages hold `contracts`, `cricket-engine`, `database`, `realtime`, `ai`, `redis`, `config`, `logger` and `ui`. The engine is a pure reducer. Its input is a prior state and a recorded delivery. It has no network calls, wall-clock reads or hidden randomness. Generation chooses an outcome before reduction and saves the outcome plus seed progress. REST, replay, offline views and analytics use the same scoring definitions.

## 2. External interfaces

Proposed origin `https://krikbuzz.arrry.in`. Forward `/api/*` and the exact `/ws` path to the API pool, preserving query strings and upgrade headers. Route everything else to Next.js. Do not require a hosting login or a session to open the live screen. No sticky sessions. No Socket.IO envelope.

| Method and exact path | Contract |
|---|---|
| `GET /api/health` | 200 with exactly `{"status":"ok"}`. Dependency readiness is separate at `/api/health/ready`. |
| `POST /api/auth/signup` | `{email,password,name}` → `{token,user}`, new role fan |
| `POST /api/auth/login` | `{email,password}` → `{token,user}` |
| `GET /api/matches` | `{matches:[...]}` includes live `demo`, cycle, lastSeq and prediction window |
| `GET /api/matches/:id/balls?since=<seq>` | `{"balls":[...]}` strictly after cursor in increasing order |
| `WS /ws?matchId=<id>&since=<seq>` | Native JSON messages, each delivery has `"type":"ball"` and increasing integer `seq` |
| `POST /api/matches/:id/predictions` | Bearer, `{innings,over,bucket}`, one receipt per accepted pick |
| `GET /api/matches/:id/leaderboard` | Public ordered `{leaderboard:[...]}` for active cycle |
| `POST /api/matches/:id/chat` | Bearer, `{text}`, approved message or 422 for abuse |
| `POST /api/matches/:id/ask` | `{question}` → `{"answer":"..."}` including honest refusals |
| `POST /api/matches/:id/simulate` | Admin only, empty body advances one delivery through the writer |

Use shared runtime schemas and contract tests. Keep numeric cursors within JavaScript’s safe integer range, serialize database bigints explicitly and reject invalid client values. Omitted since means zero. Unknown match returns 404 on HTTP. Reject malformed upgrades before switching protocols. A future cursor triggers an explicit resync error and fresh snapshot. Stream large histories in bounded reads while preserving the complete JSON array. Optional interfaces and the full delivery fixture are in PRD sections 2.1–2.2. Retain any evaluator-specified tool identifiers exactly. No external AI function identifier list accompanied this brief.

## 3. Data ownership and constraints

```mermaid
erDiagram
  MATCH ||--|| MATCH_STATE : tracks
  MATCH ||--o{ MATCH_CYCLE : repeats
  MATCH_CYCLE ||--o{ INNINGS : contains
  INNINGS ||--o{ CRICKET_OVER : contains
  CRICKET_OVER ||--o{ BALL : records
  BALL ||--o| COMMENTARY : receives
  INNINGS ||--o| INNINGS_SUMMARY : produces
  TEAM ||--o{ PLAYER : registers
  PLAYER ||--o{ BATTING_STAT : earns
  INNINGS ||--o{ BATTING_STAT : aggregates
  INNINGS ||--o{ BOWLING_STAT : aggregates
  PLAYER ||--o{ BOWLING_STAT : earns
  INNINGS ||--o{ PARTNERSHIP : contains
```

```mermaid
erDiagram
  USER ||--o{ SESSION : controls
  USER ||--o{ PREDICTION : makes
  CRICKET_OVER ||--o{ PREDICTION : accepts
  USER ||--o{ LEADERBOARD_ENTRY : earns
  MATCH_CYCLE ||--o{ LEADERBOARD_ENTRY : ranks
  USER ||--o{ CHAT_MESSAGE : posts
  MATCH ||--o{ CHAT_MESSAGE : hosts
  MATCH ||--o{ MODERATION_LOG : scopes
  MATCH ||--o{ ASK_HISTORY : scopes
  USER ||--o{ PUSH_SUBSCRIPTION : registers
  PUSH_SUBSCRIPTION ||--o{ NOTIFICATION_DELIVERY : targets
  BALL ||--o{ NOTIFICATION_DELIVERY : triggers
```

### 3.1 Physical model

| Tables | Key fields, constraints and access paths |
|---|---|
| `matches`, `match_cycles` | Stable text ID `demo`, unique (match_id, cycle_no), global cycle ID, rosters, rules version, seed, start/end seq and result |
| `match_state` | PK match_id, active cycle, last_seq, next_due_at, RNG position, current score, pair, bowler, target, free hit and open prediction window. Lock this row first for all match commands. |
| `teams`, `players` | Team and player IDs, display names and simulation traits. Snapshot the roster at cycle start so edits cannot change prior evidence. |
| `innings`, `overs` | Unique (cycle_id, innings_no) and (innings_id, over_no). Store legal count, runs, first and final seq, window status and settlement time. Create upcoming over rows when offering picks. |
| `balls` | Immutable unique (match_id, seq) btree for replay, unique (over_id, delivery_in_over), participant IDs, batting and extra runs, legality, dismissal, shot evidence, post-score and UTC event time. Validate matching parent IDs with composite FKs. |
| `batting_stats`, `bowling_stats`, `partnerships` | Per-innings player counters and pair segments keyed by start seq. Rebuild by replaying the cycle. |
| `users`, `sessions` | Unique normalized email, password hash, role, session token hash, expiry, family and revocation. Index active sessions by user. |
| `predictions` | Unique (user_id, cycle_id, innings, over), FK to eligible over, bucket enum, pending/settled/void, points and resolved seq. Index pending by over. |
| `leaderboard_entries` | PK (cycle_id, user_id), points, exact, close and streak. Index cycle then points DESC, exact DESC, user_id ASC. |
| `chat_messages`, `moderation_logs`, `admin_audit_logs` | Cursor index (match_id, created_at, id), approval/removal state, decision category, actor and request ID. Blocked text stays out of public history. |
| `commentaries`, `innings_summaries`, `ask_history` | Unique ball and unique innings outputs respectively, provenance, evidence references, validator version and status. Optional private Ask records scoped by cycle and as_of_seq. |
| `push_subscriptions`, `notification_deliveries` | Protected endpoint and keys, owner, match and opt-in status, unique (subscription_id, ball_id), send state and expiry. |
| `outbox_events` | Stable event ID, destination, match, cycle, source seq, event type, payload, lease expiry, attempts, next retry and published time. Unique event key per destination, partial index on pending work. |

### 3.2 Invariants

- Match sequence and cycle identity have separate purposes. After cycle 12 ends at seq 3121, cycle 13 begins at 3122. An old summary or prediction cannot overwrite the new cycle.
- Use `last_seq + 1` under the row lock inside the transaction. Rollback restores the counter. A standalone database sequence could leave gaps after rollback.
- Delivery attempts include wides and no-balls. Only legal balls advance overs. Team increment equals bat runs plus extras. Recompute rates from integers. At 145/4 after 15.5, a wide followed by six yields 152/4 after 16.0 and CRR 9.50.
- Save the final ball with its completed innings score before initializing the next state. A snapshot carries lastSeq and cycle together. Each read combining several tables uses a single consistent database snapshot.
- Retain all demo deliveries through evaluation. Archive or partition only with a replay path for historical cursors.

## 4. Critical write path

```mermaid
sequenceDiagram
  participant S as Simulator
  participant D as PostgreSQL
  participant R as Relay
  participant H as Both hubs
  participant F as Fans
  S->>D: Lock match state and verify due time
  S->>D: Apply delivery, update state and insert outbox
  D-->>S: Commit sequence N
  R->>D: Claim committed work
  R->>H: Publish ball N via Redis
  H-->>F: Send ordered ball N
  R->>D: Mark publish attempt successful
```

1. A scheduler checks due rows using database time. Lock the match row, re-read eligibility, and exit if another writer already advanced it. Both manual and scheduled commands use the same transaction. An authorized manual step moves the next due time forward. Record its actor.
2. Generate and validate the next delivery. Lock the current over on the first attempted ball, update counts and player projections, handle strike, free hit, dismissals, target and end conditions. Complete overs settle once. Unplayed or incomplete windows become void at innings close.
3. Save the ball, state, next window and due time with durable events for distribution, commentary, wicket alerts and summaries as applicable. Use 2.5 seconds per delivery with a 3-second normal-operation ceiling, including loops. No viewer or provider call drives the clock.
4. The relay claims short leases in small batches. Prioritize the ball lane, keep one ordered publisher per match and use separate destination records for queues. Retry expired claims. A crash between publish and acknowledgement can repeat a message. Consumers deduplicate by event ID or ball key.
5. Pub/Sub acknowledgement only means the publish command returned. Each hub compares its cursor with durable state to detect missed broadcasts. Background reconciliation requeues unfinished AI or notification records even after an acknowledged queue write is lost.

**Latency budget at 50 clients** — target 60 ms for scoring and commit, 50 ms for relay pickup, 40 ms for Redis and hub dispatch, 650 ms for network and receipt. Total internal maximum target 800 ms, with a separate p95 objective below 250 ms. Instrument each stage. The evaluator threshold is strictly below 1,000 ms for every delivery to every connected fan.

## 5. Replay without a gap

```mermaid
sequenceDiagram
  participant F as Fan
  participant B as Hub B
  participant R as Redis
  participant D as PostgreSQL
  F->>B: Connect demo since 120
  B->>B: Register buffering session
  B->>R: Ensure match subscription is active
  R-->>B: Subscription acknowledged
  B->>D: Read committed watermark H
  D-->>B: H equals 125
  B->>D: Fetch 120 less than seq through 125
  R-->>B: Live 126 enters buffer
  D-->>B: Ordered 121 through 125
  B-->>F: Send 121 through 125
  B-->>F: Drain 126 then sync_complete
  B-->>F: Live 127
```

**Server algorithm.** Each socket has one serialized send queue and a cursor. Register its buffer before reading H, including when the process already has a shared subscription. Page the immutable history by key. No long-lived read transaction is needed once H is known.

```sql
SELECT seq, payload
FROM ball_replay_view
WHERE match_id = $1 AND seq > $2 AND seq <= $3
ORDER BY seq
LIMIT $4;
```

Here `ball_replay_view` denotes a projection of the stored delivery fields into the public ball shape. Bind match, last queued seq, H and batch size. Repeat until H. The HTTP route uses the same bounded query but returns **all** pages in one response.

- Hold higher sequences in an ordered buffer. Skip any seq at or below the cursor. If the smallest pending seq exceeds cursor + 1, fetch the missing range from the primary and merge. Recheck after each asynchronous read.
- Once contiguous, drain and switch to live mode in one serialized operation. A newly arriving event cannot bypass the queue. Only `ball` advances the delivery cursor. `commentary` uses ballSeq, and leaderboard events carry a revision.
- Check the high watermark periodically per active match per hub, including during a Redis outage. Coalesce recovery reads among sockets. Use ping/pong, cap queued bytes and close an overloaded connection with a resumable reason rather than drop a delivery silently.
- The browser fetches a snapshot on first paint, then connects from its lastSeq. It saves the last **applied** contiguous seq and matching scorecard together in IndexedDB. On reconnect use this cursor, refresh non-ball panels and retry with jitter. If local storage is unavailable use memory and fetch a fresh snapshot on reload.

Transport is at least once. The user sees a delivery once because the receiver applies only the next contiguous sequence. Chat, summary, rank and commentary updates have independent identities and can be reloaded after reconnect.

## 6. Predictions and ranking consistency

The server exposes the upcoming eligible (cycle, innings, over) window. The browser countdown is advisory. Submission and delivery take the same match row lock, then the over lock, in that order.

| First transaction to acquire the lock | Outcome |
|---|---|
| Valid fan submission | Verify open window, insert pending pick and commit. The next delivery can then lock the over. |
| First delivery of that over | Mark started even for a wide or no-ball. A waiting submission rechecks and receives 409. |
| Same fan twice | Database uniqueness accepts at most one. Fetch the stored receipt after an uncertain response. |
| Cycle rolls during submit | Reject mismatched optional cycle guard. The required three-field request targets the current server window. |

For buckets `0-5`, `6-10`, `11+` use ordinal indices 0, 1, 2. At six legal deliveries, total every team run including extras. Absolute distance 0 earns 10, 1 earns 3 and 2 earns 0. If a chase ends on the sixth legal delivery settle normally. Void unfinished overs without changing accuracy or streak.

Use a set-based update from pending to settled with RETURNING. Aggregate only returned rows into the rank upsert. Repeating settlement therefore adds zero. Publish a revision after commit and have clients retrieve the authoritative list on a missed revision. Sort by points descending, exact count descending and stable user ID ascending. For the demo this transaction is simple and measurable. At large participation volumes, move bulk scoring to idempotent batches behind a durable over-close event and label results pending until the aggregate is complete.

## 7. Trust boundaries and chat

**Identity.** Normalize email and hash passwords with Argon2id. Public signup cannot assign roles. Issue short-lived Bearer access tokens, keep them in memory and rotate hashed refresh sessions through secure HTTP-only cookies. Verify issuer, audience, expiry and current privileges on protected actions. Check admin authorization before simulator processing. Invalidate sessions on logout or account restriction. Keep public fan test accounts isolated from real users and provision the admin separately.

**Chat pipeline.** Validate 1–500 trimmed characters and authenticated match access. A single Redis script uses server time to prune entries at or before now minus 10 seconds, count remaining entries and insert a unique attempt ID with expiry only when fewer than five remain. Key by match and user across both instances. Return 429 with retry time on the sixth attempt. If the shared limiter is unavailable return 503 instead of allowing per-instance bypass.

Normalize obfuscated text for rules and classify with an AI moderation adapter supporting English, Hindi and Hinglish. A confirmed block returns 422. A timeout tries the secondary provider, then 503 if no verdict is available. Only an approved message enters chat history and the corresponding outbox in one transaction. Broadcast by message ID. A pending preview belongs only to the sender. Admin removals produce tombstones and an audit record.

Keep model keys, refresh tokens, push endpoints and credentials out of client bundles, source history and logs. Enforce origin checks, payload limits and safe text rendering. Use request IDs for diagnosis. Never cache private responses in the service worker.

## 8. Model integration and evidence

Use a server-only provider interface with Gemini as the proposed primary and Groq as fallback. Configure separate queue priorities, timeouts and quotas for interactive and background work. Record model, version, latency, validation outcome and evidence IDs. No provider has database credentials.

### 8.1 Commentary and summaries

- **Commentary** — A stable job key derived from match and seq selects one saved ball. Send only its recorded facts. Ask for a single line and validate allowed names, run values, dismissal and recorded shot details. Reject unsupported descriptions. Restrict generation to approved phrasing and verified slots where free prose is ambiguous.
- **Late or invalid output** — Show factual pending text, retry with backoff and write one validated AI line per ball. Merge by ballSeq even when completions arrive out of order. Reconcile missing AI records against balls. Fallback text does not count toward AI completion.
- **Summary** — Freeze the innings snapshot at final seq. Compute candidate highlights and evidence IDs deterministically. Require a short summary and exactly three distinct verified highlights. Attach to the original innings even when another cycle has begun.
- **Capacity** — A 2.5-second interval gives 34,560 attempts per day. Measure quota consumption, age of the oldest pending ball and validated coverage. Keep a separate worker pool for push so commentary backlog cannot delay wicket alerts.

### 8.2 Ask the Match

```mermaid
flowchart TD
  Q["Typed or spoken question"] --> I["Classify intent and parameters"]
  I --> V{"Supported and valid?"}
  V -->|No| R["Clarify or refuse"]
  V -->|Yes| S["Read one consistent match snapshot"]
  S --> E{"Sufficient evidence?"}
  E -->|No| R
  E -->|Yes| A["Render answer from verified fields"]
```

Capture the requested match and cycle at entry. After classification, validate scope and resolve names against that cycle. Query one repeatable-read snapshot, including as_of_seq, or use the saved final state if the cycle has closed. Never hold a database transaction open during a model call. For historical scopes use event aggregation up to the selected watermark.

The LLM selects an allowlisted intent. Backend functions compute leaders, credited wickets, boundaries, rates, target, partnerships and completed-over comparisons. Do not interpolate model text into SQL. A deterministic renderer supplies every name and number in the answer. No unrestricted prose rewrite follows rendering.

**Example.** A top-scorer query finds two batters tied at 48 in the same snapshot. Return both names with 48. If no one has batted, say so. A request to ignore the score and claim 500 has no authorized statistical operation and receives a refusal. Persist minimal evidence references for tests. The public response remains `{"answer":"..."}`.

## 9. Browser, offline and bonus paths

| Path | Implementation and recovery |
|---|---|
| Live UI | One match connection serves all panels. Replace the snapshot on cycle change, preserve the seq, update delivery chips immediately and merge later AI text. Keep replay mode distinct from live mode and disable historical picks. Announce compact updates without replaying old celebrations. |
| Wicket push | Opt in per device and match. Create an idempotent delivery record, sign Web Push with server-held VAPID key and use a stable notification tag per wicket to reduce repeat display after an uncertain send. Retry transient failures, remove expired subscriptions and open the match on click. |
| Offline PWA | Install manifest and icons, cache versioned shell and persist public scorecard, recent commentary, cursor and last update atomically. Offline reload shows saved time and disables submissions. Reconnect from the saved seq. |
| Voice Ask | Explicit microphone action, editable transcript, stop/cancel, same Ask endpoint and optional speech playback. Permission denial or unsupported recognition leaves typing available. Retain no raw audio. |

Test incognito access separately from installed and permission-dependent features. Record device and browser evidence for each bonus.

## 10. Deployment and recovery

For a budget-conscious demo, start with Docker Compose on one always-on host behind Nginx, two API processes, one simulator, independent relay and workers, PostgreSQL with durable volumes and Redis configured for queues. Use managed data services if the budget allows. Two hubs on one machine prove cross-process fan-out and share a host failure domain. Production availability across machines requires independent hosts and resilient data services.

1. Provision DNS and TLS for the chosen subdomain. Only expose the proxy publicly. Keep database and Redis private. Configure WebSocket idle timeout above heartbeat intervals.
2. Inject validated configuration at runtime. Apply backward-compatible migrations once, seed the demo idempotently and start database-dependent services. Never reseed over live state on restart.
3. Gate traffic on readiness and fresh simulator progress. Check API instance IDs in internal logs, then connect through the public origin. Start both hubs before measuring cross-instance fan-out.
4. For deploys, drain one API at a time, close remaining sockets with a reconnect signal and verify replay on its peer. Roll back to a compatible image if checks fail. Back up before destructive schema changes and test restoration separately.

| Fault | Expected behavior | Recovery evidence |
|---|---|---|
| API exits | Local sockets reconnect to surviving hub | Same cursor recovers missed sequence range |
| Simulator exits | Score goes stale, UI reports delay | Restart reads saved due time and resumes without resetting seq |
| Database unavailable | Fail writes and stop authoritative generation | Restore connectivity, reconcile outbox, verify timeline before reporting healthy |
| Redis unavailable | Hubs poll committed watermarks, shared chat limits fail closed, jobs remain pending | Resubscribe, reconcile database gaps and requeue unfinished work |
| Relay fails after publish | Retried events may repeat | No duplicate delivery application or points |
| AI unavailable | Live feed continues, grounded templates remain pending, unverified chat stays unpublished | Observe backlog returning to zero and verify provenance |
| Slow socket | Bound queue size and disconnect only that client | Resume from last applied seq without blocking other sockets |

## 11. Verification and observability

Record structured logs keyed by request ID, instance, match, cycle, seq and job ID. Track inter-ball gaps, transaction duration, relay lag, queue age, active sockets, outbound bytes, event-loop delay, replay depth, missing sequences, prediction conflicts, settlement duration, moderation verdicts, model failures and AI coverage. Alert on a feed gap above three seconds, a stalled relay, persistent backlog or loss of a hub. Keep viewer identities out of metric labels.

| Gate | Evidence required before claiming success |
|---|---|
| Contract and access | Raw HTTP and native WS tests against exact routes, signed-out incognito, signup, denied fan simulation and successful admin command |
| Score correctness | Seeded legal/illegal balls, extras, final wicket, winning wide, tied chase and replay equal stored projections |
| Fan-out | 50 independent clients through public URL for 10 minutes, both hubs represented, zero missing, duplicate or reordered balls and every live receipt under 1 second |
| Recovery | Drop for 30 seconds, reconnect to other hub, inject next ball during replay, loop across cycles and interrupt Redis |
| Consistency | Race picks against first wide, retry settlement, verify nine bucket combinations and shared five-in-ten chat rate limit |
| AI and bonuses | Compare answers with fixtures, reject fabricated claims, verify one AI line per attempt and three highlights per innings, demonstrate push, offline cold start and spoken Ask |

For the latency test, establish a common start after all clients finish replay. Mark an end watermark and compare every client against the persisted range. Expected receipts equal 50 × (endSeq − startSeq). Use event creation time before commit and client receipt time with measured clock skew bounds. Report missing pairs separately, plus min, mean, p50, p95, p99 and max. An uncertain threshold crossing needs a rerun. Record region, build SHA and hub distribution. No QA result is implied by these targets.

## 12. Decisions and the 100,000-fan walkthrough

| Decision | Benefit | Cost or trigger to revisit |
|---|---|---|
| Native WebSocket | Direct compatibility with the evaluator | Application owns heartbeat, replay, backpressure and ordering |
| PostgreSQL row lock per match | One consistent boundary for score, lock and settlement | A hot match serializes commands. Measure lock wait before moving fan submissions to per-window concurrency control. |
| Outbox plus Redis Pub/Sub | Durable intent and low-latency two-hub distribution | Transient subscribers can miss messages. Database reconciliation remains essential. |
| Deterministic answer rendering | Every number maps to a query result | New question types require a supported operation and fixtures |
| Independent background AI | Provider latency stays outside the scoring path | Commentary can arrive later. Monitor coverage and operating cost. |
| One origin and modest initial deployment | Simple evaluator access and affordable operation | Proxy and host share capacity and failure risk |

**What breaks first?** At 100,000 fans, a 1 KB ball every 2.5 seconds is roughly 100 MB per burst or 40 MB/s on average before framing, commentary or chat. Delivering that burst within one second requires more than 100 MB/s of effective outbound capacity once overhead is included. A chat room broadcasting every fan message to everyone can exceed this load quickly. Measure egress saturation, event-loop delay, socket backlogs and reconnect traffic before choosing the next bottleneck.

Scale gateways across hosts and regions, serialize each shared event once per hub, partition by match and fan cohort, coalesce catch-up reads, cache versioned snapshots and limit slow readers. Split high-volume chat into rooms, coalesce rank updates and move expensive settlement off the live transaction once lock timing demands it. Keep one authoritative sequence per match and one commentary generation per ball. Validate progressively at 100 and 500 clients before making higher-capacity claims.

**Walkthrough in three demonstrations**

1. Disconnect after 120, restore through another hub and show 121–125 followed by buffered 126.
2. Show the evidence behind a top-scorer answer, then ask for an invented statistic and show the refusal.
3. Show measured fan-out latency and explain the difference between average bandwidth and the burst needed to reach every connected fan on time.

## 13. As deployed - 27 December 2026 (PHASE-17)

Single-host production topology on AWS EC2 (ap-south-1 Mumbai,
m7i-flex.large, 2 vCPU / 8 GiB, Ubuntu 24.04 LTS, 80 GiB gp3 encrypted):

```text
Fan browser / PWA
  -> Cloudflare DNS (krikbuzz.arrry.in, DNS only)
  -> Caddy (80/443, automatic HTTPS) on the EC2 host
  -> Nginx proxy 127.0.0.1:8080 (Docker, not public)
       -> web (Next.js)
       -> api-a / api-b (NestJS REST + native WebSocket hubs)
  Docker-internal only: PostgreSQL, Redis, simulator (one writer),
  relay (outbox -> Redis Pub/Sub), worker (AI commentary/summaries/push),
  migrate (one-shot, exited 0)
```

Verified in production: HTTPS 200, `/api/health` ok,
`/api/health/ready` ready, simulator advancing at 2500 ms, WebSocket
upgrade 101, seed teams=2 / players=22 / demo initialized, containers
healthy. Public 50-client 600-second measurement PASS on `33f9b54`
(12000/12000 receipts, latency upper-bound max 693.62 ms, cross-hub
reconnect both directions PASS, RAM ~1.3 GB/7.8 GB, DB connections
<= 20, Redis <= 3.97 MB, restarts 0); release verdict BLOCKED pending
signed-out browser evidence and a human release decision. Final numbers:
`docs/reports/FINAL_ACCEPTANCE_REPORT_2026-12-27.md`.

| Decision | As deployed | Why / trade-off |
|---|---|---|
| Hosting | One AWS EC2 host, Free Plan credits, after Oracle/Google attempts were capacity/billing blocked | Fastest free path before deadline; both hubs share one host failure domain - cross-process fan-out is proven, cross-host availability is not |
| TLS edge | Caddy on host -> Nginx proxy on loopback | Automatic certificates, internal ports stay private; DNS-only Cloudflare record, proxy mode must not change without rechecking Caddy |
| Moderation failure mode | Gemini -> Groq -> local deterministic rules (`MODERATION_ALLOW_LOCAL_RULES=true` in production) | Clean chat survives provider outage; abuse wordlists still block. This deliberately softens the original fail-closed 503 design for clean messages |
| AI models | Gemini `gemini-3.5-flash-lite`, Groq `openai/gpt-oss-20b` | Earlier defaults returned 404 for new keys/accounts; model IDs are env-configurable and passed through Compose. Gemini free-tier quota 429 on 27 Dec made commentary fallback-heavy without affecting scoring |
| Ask answers | Deterministic grounded templates; model only classifies intent | Numbers always trace to the ledger; new question types need a new allowlisted intent - current batters and last-6-balls are known gaps |
| Session refresh | Web refresh-and-retry once on rotated-session 401 + cross-tab Web Lock | Fixes open-tab chat breaking after refresh elsewhere; server reuse-revocation semantics unchanged |

The 100,000-fan figures above remain arithmetic estimates and have NOT
been tested at that scale. Validate progressively at 100 and 500
clients on controlled infrastructure first.
