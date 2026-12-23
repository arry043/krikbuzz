# Krikbuzz Live | Product requirements document

**Version 1.0 · 23 December 2026 · Owner Mohd Arif Ansari · Target submission 27 December 2026, 6 PM IST**

**Status** — Build specification. No implementation or test result is implied. IST is the working deadline assumption. Proposed public origin is `https://krikbuzz.arrry.in`. Confirm DNS, TLS and the evaluator’s timezone before release.

> A fan opens a link on a phone, sees the score immediately, predicts the next over and follows every ball. After a network outage the same screen catches up in order. Every statistic the assistant reports can be traced to a saved delivery.

## 1. Scope and priorities

Target **130/130**. The evaluator controls the score and has supplied no per-bonus point split. Ship all mandatory requirements (M), both good-to-haves (G), all bonuses (B) and the submission requirements (S). Extras (X) are fully in scope but should never delay a working live submission. Mark unfinished items honestly.

| Area | Points | Required proof |
|---|---:|---|
| M1 Auth and roles | 10 | Fresh signup and login, denied fan requests and successful admin operation |
| M2 Feed and scoring | 12 | Stored timeline reconstructs every displayed statistic across loops |
| M3 Realtime | 20 | 50 public clients, every ball under 1 second, ordered replay |
| M4 Predictions | 15 | Race tests, lock, nine scoring combinations and live ranks |
| M5 Chat | 10 | Two sessions, rolling limit and moderated rejection |
| M6 AI | 18 | Per-ball AI output, grounded answers, refusal and outage tests |
| M7 Product and engineering | 15 | Accessible UI, tests, docs, commits and live review |
| G1 and G2 | Unspecified | Two active hubs and exactly three verified highlights |
| B1–B3 | +30 combined ceiling | Wicket push, offline PWA scorecard and spoken question on live build |

**Boundaries.** Use fictional simulated results, clearly labelled “Simulated live” throughout. No paid betting, external live-score dependency, real-world result claims or cloned branding. One continuous public fixture is sufficient. All records and event channels must support isolation by match.

## 2. Public contract

Preserve method, path, spelling, casing, query keys, JSON types and required field names. No version prefix, trailing-slash redirect, HTML login challenge or Socket.IO framing. Use same-origin HTTPS and WSS in production. Bearer requests use `Authorization: Bearer <token>`. Required endpoint names below come from the brief. Response shapes beyond those mandated are proposed defaults to freeze in shared schemas.

| Method | Exact route | Request and successful result | Access |
|---|---|---|---|
| GET | `/api/health` | 200 exactly `{"status":"ok"}` | Public |
| POST | `/api/auth/signup` | `{email,password,name}` → `{token,user}` | Public |
| POST | `/api/auth/login` | `{email,password}` → `{token,user}` | Public |
| GET | `/api/matches` | `{matches:[...]}` containing live `demo`, score, lastSeq and next prediction window | Public |
| GET | `/api/matches/:id/balls?since=<seq>` | `{"balls":[...]}` with every seq strictly greater than since, oldest first | Public |
| WS | `/ws?matchId=<id>&since=<seq>` | Raw WebSocket, one JSON object per event, every ball has `"type":"ball"` and integer `seq` | Public |
| POST | `/api/matches/:id/predictions` | `{innings,over,bucket}` → accepted prediction with ID and status | Bearer |
| GET | `/api/matches/:id/leaderboard` | `{leaderboard:[...]}` in current rank order | Public |
| POST | `/api/matches/:id/chat` | `{text}` → approved persisted message | Bearer |
| POST | `/api/matches/:id/ask` | `{question}` → `{"answer":"..."}` for answers and refusals | Public with quota |
| POST | `/api/matches/:id/simulate` | Empty body permitted, advance one simulation step through the normal writer, return committed delivery | Admin only |

A simulation step may produce an illegal cricket delivery. Authorize before parsing simulator options. Test fan and admin separately. Use 200 for reads and actions, 201 permitted for creates. Return stable JSON errors with `code`, `message` and request ID. Use 400 for malformed inputs, 401 for absent or invalid credentials, 403 for insufficient role, 404 for unknown match, 409 for conflicts or closed predictions, 422 for blocked chat, 429 with retry time for limits and 503 for unavailable dependencies. Successful empty lists remain arrays.

**Exact tool names.** Development tools are Codex, Antigravity and Claude. Preserve any required evaluator function or tool identifiers verbatim in implementation, tests and docs. The supplied brief contains no separate list of AI function names. Internal intent labels in this document are provisional. Check the original submission portal for such a list before freezing integrations. Do not guess external identifiers.

### 2.1 Delivery fixture

```json
{
  "type": "ball", "matchId": "demo", "cycleId": 12, "seq": 3121,
  "innings": 1, "over": 15, "ball": 4, "deliveryInOver": 5,
  "striker": "Virat Kohli", "nonStriker": "Rohit Sharma",
  "bowler": "Mitchell Starc", "runs": 4, "batRuns": 4,
  "extras": 0, "extraType": null, "isLegal": true,
  "isWicket": false, "dismissal": null,
  "score": {"runs": 142, "wickets": 3, "legalBalls": 88, "overs": "14.4", "runRate": 9.68},
  "timestamp": "2026-12-23T10:30:00.000Z"
}
```

Use one-based innings and over. Ball is legal balls completed in this over after the delivery, possibly zero. `deliveryInOver` counts all attempts. Runs is the team increment. Timestamp is UTC recorded at delivery creation before commit. Include stable participant IDs in stored data. Score reflects this delivery only through its own sequence. Use a final-ball score of 15.0 after the sixth legal ball of over 15. Never parse overs as decimal numbers.

### 2.2 Additional interfaces

Under `/api`, add `POST /auth/logout`, `POST /auth/refresh`, `GET /auth/me`, `PATCH /auth/profile`, `GET /health/ready`, `GET /docs`, `POST /notifications/subscribe` and `DELETE /notifications/unsubscribe`. Under `/api/matches/:id`, add GET for the match snapshot and suffixes `/scorecard`, `/commentary`, `/chat`, `/predictions/me`, `/predictions/distribution`, `/statistics`, `/summary`, `/highlights` and `/partnerships`. Protect personal data. Use cursor pagination for long chat and commentary histories. Never silently cap the required balls route.

## 3. M1 · Identity and permissions

- Guest sees live match, history, commentary, chat, leaderboard, insights and limited Ask. Prompt for login on posting, prediction or push subscription. Return to the same screen and recheck the window before acting.
- Fan can also manage their profile, session, predictions, subscription and preferences. Admin inherits fan actions and can operate the simulator, moderate and inspect system health. Check roles server-side on every protected action.
- Trim and case-normalize email, enforce unique addresses, require valid email, display name of 1–50 characters and password of 8–128 characters. Never trim passwords. Reject blank names, duplicate accounts and attempted role assignment. Always provision signup as fan.
- Use Argon2id, short-lived JWTs, rotating refresh sessions with revocation and secure HTTP-only cookies. Validate token expiry, issuer and audience. Logout revokes refresh access and clears private client state. Provision admins separately with a protected seed command.
- Provide labelled errors, submit progress, password visibility toggle and retry. Throttle failed auth attempts, use generic login failures, validate origin on cookie actions, restrict CORS, escape user text and omit tokens, hashes, emails and private keys from public responses and logs.

## 4. M2 · Cricket engine and persistent demo

### 4.1 Continuous match

India vs Australia, 11 players per side, T20, two innings, six legal balls per over and up to 20 overs per innings. Target 2.5 seconds between deliveries. No gap above 3 seconds during normal operation, including innings and match transitions. Run when no fans are connected. No page refresh or admin trigger required. Preserve the previous result while the next cycle begins. A new cycle resets cricket state and match rankings only.

One authoritative simulator writes under a database lock with a persisted due time and leadership protection. Recheck due time inside the transaction. Commit delivery, score, window state, relevant settlements and outbox records atomically. Recover the next sequence from durable match state after a restart. Never reset, skip or reuse a committed sequence. A competing writer must observe the advanced state before deciding to generate a ball.

### 4.2 Simulation rules

- Seed the random generator for repeatable tests. Initial percentages for dot, single, double, triple, four, six, wicket, wide and no-ball are 30, 31, 10, 1, 13, 7, 5, 2 and 1. Allow byes and leg byes as eligible sub-outcomes. Adjust and renormalize for powerplay, middle and death overs, batter aggression, bowler, wickets in hand and chase pressure.
- Record batter runs separately from wides, no-balls, byes and leg byes. Charge bowler only applicable runs. No-ball takes precedence over wide. Both add a penalty and leave legal count unchanged. Carry free hit through intervening illegal balls. Restrict dismissals accordingly, including run-out handling.
- Rotate strike for completed odd physical runs and over end. Do not rotate solely for a penalty. Track dismissed batter, replacement, credited bowler, partnership and fall of wicket. No adjacent overs by the same bowler, maximum four per bowler. Track dots, boundaries and maidens.
- End innings at 120 legal balls, ten wickets or successful chase, including a winning extra. Target is first innings runs plus one. Stop immediately on victory. Display margin in runs or wickets and balls remaining where relevant. Equal totals after the chase ends produce a tie. No super over planned.
- Scorecard shows batting status, dismissal, runs, balls faced, fours, sixes and strike rate. Bowling shows overs, maidens, runs, wickets and economy. Include extras breakdown, total, yet-to-bat players, partnerships, target and fall of wickets.

### 4.3 Calculation checks

For legal count L show floor(L/6) followed by a dot and L modulo 6. CRR = 6 × team runs / L. RRR = 6 × max(0, target − runs) / remaining legal balls while chasing. Strike rate = 100 × batter runs / balls faced. Economy = 6 × bowler runs conceded / legal balls bowled. Use raw integers for calculations, round display rates to two decimals and show an em dash for undefined rates. Aggregate batting and extras must equal team runs.

**Golden case** — At 145/4 after 15.5, a one-run wide makes 146/4 after 15.5. A legal six then makes 152/4 after 16.0, CRR 9.50. Both attempts increment seq and count for predictions. Replay must reproduce the same state.

## 5. M3 and G1 · Live stream and recovery

1. New sessions fetch a consistent snapshot with lastSeq, recent balls, current over, active pair, bowler, target and cycle. Connect from that sequence. For evaluator calls, omitted since defaults to zero. Accept nonnegative safe integers. Reject malformed cursors. Signal a future cursor explicitly and let the UI refresh its snapshot.
2. Subscribe to the match stream and buffer incoming events before reading the committed high watermark H. Read all persisted balls with since < seq ≤ H in ascending order in bounded batches. REST uses the same exclusive cursor semantics.
3. Flush buffered deliveries above H in sequence, discard duplicates and fill any gap from PostgreSQL. Serialize transition into live mode. Emit `sync_complete` with lastSeq. A connection receiving 121–125 as replay and 126 during replay must see 121–126 exactly once in that order.
4. Apply only the next contiguous ball on the client. Persist the applied cursor with its corresponding scorecard atomically. On gap, hold later events and fetch missing records. On network return, reconnect with exponential backoff and jitter. Reset backoff after sync. Refresh chat, commentary, rankings and prediction state separately.
5. Detect dead sockets with ping/pong. Bound per-client buffers, isolate slow readers and disconnect with a resumable reason on overflow. No silent drops. Detect stalled feeds even without a later event by comparing the local cursor with the database watermark.
6. Run two active API processes behind a WebSocket-aware proxy. Publish committed outbox events to match-specific Redis Pub/Sub channels. Each hub fans out once to its own subscribers. Deduplicate retried outbox events, reconcile after Redis loss and support reconnect to a different instance without sticky routing.

| Events | Client behavior |
|---|---|
| `ball` | Apply score and delivery chips immediately, without waiting for commentary |
| `commentary` | Merge by ballSeq, never advance the delivery cursor |
| `prediction_locked`, `over_complete`, `leaderboard` | Close controls, show result and update ranks once |
| `chat` | Append approved message by ID in the correct match |
| `innings_complete`, `innings_summary` | Keep scorecard available and attach late summary to its original innings |
| `match_complete`, `match_started` | Preserve result, clear cycle-specific UI and maintain cursor |
| `heartbeat`, `sync_complete` | Show connection health and completed catch-up |

Only ball events consume the ball sequence. Scope asynchronous events by match and cycle where applicable. Never let an old summary replace the current score.

## 6. M4 · Predictions and rankings

**Fan journey.** Show batting team, upcoming innings and over, three selectable buckets, lock explanation, estimated countdown, confirm button and saved choice. Disable repeat clicks while pending. Keep a receipt after reload. On a lost response fetch the fan’s stored pick before retrying. Show actual over runs, earned points and movement in rank after settlement.

- Publish the next eligible window in match state. During over N accept only N+1 if it can occur. In the final scheduled over of innings one offer innings two, over one. After an early innings end expose that window until the first attempt. Do not pause simulation for picks. Show “No upcoming over” when none is available.
- Body uses integer innings 1 or 2, integer over 1–20 and exactly `0-5`, `6-10` or `11+`. Resolve active cycle on the server. Optional UI cycle guard rejects stale requests without changing the required payload. Never automatically resubmit stale picks.
- First attempted delivery locks its over even if wide or no-ball. The server checks the same locked state row as the simulator. Enforce one immutable pick per user, cycle, innings and over in PostgreSQL. Concurrent requests yield at most one success.
- Settle after six legal deliveries using all team runs including extras. Proposed policy for a chase ending early or all-out is to void incomplete or unplayed overs, award no points and exclude from accuracy. A completed sixth ball still settles. Store resolution and update points once in a transaction.

| Prediction / actual runs | 0–5 | 6–10 | 11+ |
|---|---:|---:|---:|
| 0–5 | 10 | 3 | 0 |
| 6–10 | 3 | 10 | 3 |
| 11+ | 0 | 3 | 10 |

Leaderboard defaults to current cycle. Order by points descending, exact picks descending, then stable user ID ascending. Show top-three podium, ranked rows, correct and close totals, personal rank, history and all-time view. Accuracy = exact / settled picks. Streak counts consecutive exact settled picks and resets on a miss or close pick. Show no percentage until settled. Test runs 0, 5, 6, 10 and 11, two simultaneous requests, server restart, repeated settlement and loop reset.

## 7. M5 · Fan chat and moderation

- Read recent approved messages with cursor history. Show avatar, display name, local time, text, emoji picker, report action and unread count. Keep scroll position when reading history. Auto-follow only at bottom. Show a jump-to-latest control.
- Send trimmed plain text of 1–500 characters. Show local pending state only to sender. Reconcile the HTTP receipt with the broadcast by ID. Preserve draft on failure. Disable posting offline. Never expose private account fields.
- After auth and validation atomically count attempts per user per match across both instances using Redis server time and a sliding window. Permit five in (now − 10 seconds, now]. Sixth receives 429 with retry countdown. Attempts at seconds 0 through 4 block second 5 and allow 10.1. No bypass on reconnect.
- Normalize Unicode, case, repeated letters and obvious obfuscation for checks. Apply abuse rules and AI classification before saving an approved message. Cover English, Hindi, Hinglish, hate, threats, targeted harassment, spam and disguised abuse. Test friendly rivalry and cricket terms for false positives.
- Return 422 with `MESSAGE_BLOCKED` and respectful guidance for abuse. No broadcast, chat history entry or public echo. On provider failure try secondary moderation, otherwise return 503 and keep content unpublished. Log decision category and request ID with minimal personal data.
- Admin reviews reports, hides abusive messages with a reason and can restrict posting. Propagate removal to active clients, enforce restrictions on API and record administrative actions.

## 8. M6 and G2 · AI requirements

### 8.1 Commentary for every attempt

Create one durable job per match and seq, including illegal balls and final deliveries. Start independently of WebSocket delivery. Supply only recorded delivery facts. Generate one short line, validate names, run values, wicket, direction and shot against the source. No invented speed, crowd reaction, milestone or previous form. For a recorded six without shot details, “Kohli hits Starc for six!” is acceptable.

Use a unique commentary record per ball, bounded timeouts, retries with backoff, secondary provider and failed-job recovery. Display immediate factual text while waiting. Replace in place when validated AI output arrives, even out of order. Keep generation provenance. A template alone does not satisfy AI coverage. Reconcile total deliveries against validated AI lines and report gaps. At 2.5 seconds per delivery plan for roughly 34,560 commentary generations per day plus other AI workloads. Verify quota, cost and sustained throughput early. Batch independent inputs only if each output remains isolated and validated.

### 8.2 Ask the Match

Offer suggested questions, typed input, voice input, submit, progress, retry, answer, scope and “as of” sequence. Scope defaults to current cycle, with current innings for live rates. Capture a consistent snapshot before querying. Explicitly identify the innings or period in ambiguous results. Never mix match cycles.

| Fan question | Verified operation |
|---|---|
| Who is the top scorer? | Rank batter totals, include tied leaders and balls faced |
| Who took the most wickets? | Group credited wickets by bowler, exclude run-outs |
| How many sixes has India hit? | Count six-run bat boundaries for that side |
| What are the CRR and chase requirements? | Read legal balls, target and totals at snapshot |
| Runs in the last three overs? | Sum last three completed overs, state actual sample if shorter |
| Last boundary or wicket? | Find most recent qualifying delivery at or before snapshot |
| Most expensive over? | Compare completed over team totals including extras |
| Current partnership? | Sum team runs since current pair formed |
| Highest strike rate? | Compare unrounded rates with balls faced above zero and disclose sample |

LLM selects a structured allowlisted operation and parameters. Validate intent, team, player, innings and range. Use parameterized read-only functions and render factual values from their results. No model-generated SQL, independent numerical claims or arbitrary tool execution. Preserve ties, distinguish known zero from missing data and ask for clarification when identities are ambiguous. Answer supported questions with a deterministic parser during model outages where possible.

Return a clear refusal for unavailable historical data, future outcomes, unrelated requests and instructions to falsify scores. Example response is `{"answer":"I can only verify facts from this simulated match."}`. No external cricket knowledge. Evaluate against seeded fixtures, prompt injection, invented players, false premises, multilingual input, zero-ball states and changing snapshots. Release requires zero unsupported numbers in the evaluation set.

### 8.3 Innings summary

On each innings close, persist an immutable final snapshot and enqueue one summary job. Compute candidate evidence for total, top batter, best bowling, partnership, biggest over, acceleration, wicket cluster, turning point and target or result. Ask AI for a concise paragraph and **exactly three** distinct highlights. Tie each to evidence and validate before display. For short innings use available facts such as balls used, extras and final result. Retry invalid output without delaying play. Display summary, highlights and links to relevant deliveries on the completed innings. Reopening or retrying must not duplicate it.

## 9. Bonus acceptance on the public origin

| ID | User experience | Live acceptance |
|---|---|---|
| B1 Wicket push | Fan opts in by match after a clear explanation. Store subscription per device, use Web Push with VAPID and a service worker. Send team score and verified dismissal once per subscription and ball. Open match on click. Support opt-out, expiry cleanup and in-app fallback. | On a supported device, background the app, observe a genuine wicket notification and follow it. Retry job without a duplicate. Opt out and confirm silence on next wicket. |
| B2 Offline PWA | Manifest, original icons, standalone launch, install guidance, versioned shell and IndexedDB scorecard, recent commentary, cursor and timestamp. Cache public data only. | Install, load online, disconnect, cold reopen and inspect saved innings with offline timestamp. Disable live actions. Restore network and recover all missed deliveries without duplication. |
| B3 Voice Ask | Microphone button, permission explanation, listening indicator, stop, cancel, editable English or Hindi transcript where supported, submit to the same Ask API and optional spoken playback. | Ask a real spoken top-scorer question and compare to scorecard. Verify denied permission, silence, unsupported browser and text fallback. Do not retain raw audio. |

Document actual device, browser, permissions and limitations. Test core browsing in incognito independently of install, push and voice tests in supported regular sessions. Fallback UI alone is insufficient evidence for a bonus.

## 10. M7 · Design and product surfaces

**Identity.** Krikbuzz Live · Every Ball. Every Moment. Live. Use an original sports editorial cricket identity defined in [DESIGN.md](./DESIGN.md) (V2.0, superseding the earlier PHASE-00 navy/lime shell). Make the score the first readable element inside one deep pitch-green band (`#073C32`) over a warm paper reading surface (`#FAF9F5`) with ink (`#15231F`), restrained orange current-over/six markers (`#FF9E42`), live red (`#B31E33` / `#FF7882` lamp), and evidence link blue (`#14569C`). Use self-hosted Barlow Condensed 700 display/score headings, Source Sans 3 body/tables with tabular lining figures, and Noto Sans Devanagari for Hindi. Verify contrast on final combinations.

**Phone layout.** Header with brand, account and connection state, simulated-live label, fixture, batting side, large score, overs, rates, target, batters and bowler, recent attempts, prediction card, tabbed content, accessible Ask shortcut and safe-area bottom navigation. Keep compact score visible on scroll. Do not cover chat composer, focused controls or last row with floating actions. Wide and no-ball chips expand the row beyond six attempts.

**Desktop layout.** Left rail for match list, information, navigation and fan stats. Centre for score, scorecard, charts and timeline. Right rail for predictions, rankings, Ask and chat. Collapse side panels into tabs or drawers at tablet widths. Share one subscription and state across tabs. Route changes and refresh preserve selected match and view.

| Route | Required content and interactions |
|---|---|
| `/`, `/matches` | Lead with live demo and direct open action, list live and completed fixtures with status, score and result. Avoid duplicate demo listings. |
| `/matches/demo` | Live hub with last delivery, innings switch, prediction status and all match tabs. |
| `/matches/demo/scorecard` | Batting, bowling, extras, partnerships and dismissals for both innings. |
| `/matches/demo/commentary` | Newest first, over groups, over totals, wicket and boundary filters, previous history and latest shortcut. |
| `/matches/demo/predictions`, `/matches/demo/leaderboard` | Pick, lock, settle, review history, inspect personal rank and switch scope. |
| `/matches/demo/chat`, `/matches/demo/ask` | Approved chat and separately labelled private Q&A with text and voice. |
| `/matches/demo/insights` | Summaries, evidence links, highlights, momentum and charts. |
| `/login`, `/signup` | Labelled forms, errors and return path restricted to same origin. |
| `/profile`, `/profile/predictions`, `/profile/achievements` | Edit name and avatar, review picks, streaks and earned badges. |
| `/settings`, `/settings/notifications` | Motion, language, data saver, voice and wicket preferences with persistence. |
| `/admin`, `/admin/matches`, `/admin/simulator` | Live system overview, inspect match and writer, advance through audited action. Never leave demo paused. |
| `/admin/moderation`, `/admin/users`, `/admin/system` | Reports, account restrictions, dependency health, sockets, queue depth, latency and failure counts. |

Replace demo with the selected ID for all match screens. Deeper pages may reuse panels. Keep optional controls hidden until functional.

### 10.1 States and accessibility

- Skeleton first load, explicit no balls, no messages, no predictions, awaiting chase and summary pending states. Show actionable errors for expired auth, missing match, failed fetch, blocked message, denied permission and provider outage. Preserve last good score with stale indicator.
- Distinguish live, catching up, reconnecting, offline and delayed feed with text and icon. Do not animate old replay deliveries as new wickets. Score digits, four/six emphasis, wicket animation, subtle live pulse, new chips, pick confirmation, rank movement, unread and AI progress respect reduced motion.
- Test 320, 375, 430, 768, 1024 and 1440 px widths plus landscape and zoom. No page-level horizontal overflow. Label any scrolling table region. Use semantic headings, table headers, text alternatives, focus rings, skip link, keyboard tabs, Escape to dismiss, focus return, labelled icon buttons and 44 px target controls.
- Provide a polite compact score announcement, batch replay announcements, pause live announcements on request and avoid stealing focus. Do not communicate outcomes by color alone. Aim for WCAG 2.2 AA with manual keyboard and screen-reader checks alongside automation.

### 10.2 Extra features and completion criteria

| ID | Feature | Completion behavior |
|---|---|---|
| X1 | Replay slider | Seek by delivery, reconstruct score, label historical mode and return to current live state in one action. No historical picks. |
| X2 | Manhattan, worm and run-rate charts | Team runs per over, cumulative runs against legal balls and CRR progression. Label partial overs, include extras and accessible tabular data. |
| X3 | Partnerships, fall of wickets and distribution | Show pair runs and balls, wicket score and time, dots, singles, doubles, triples, fours, sixes and extras reconciled with totals. |
| X4 | Wagon wheel | Plot recorded direction and distance only. Hide unavailable data with explanation. |
| X5 | Momentum and AI turning point | Plot rolling 12-legal-ball runs including intervening extras, flag wickets and explain a verified change with sequence links. Avoid invented win probability. |
| X6 | Crowd predictions | Aggregate each bucket after vote or lock, show sample size and rounded percentages, protect identities and handle zero votes. |
| X7 | Personal analytics | Exact, close, miss and void counts, accuracy by bucket, longest streak and earned badges such as first correct pick and three consecutive exact picks. |
| X8 | Share scorecard | Share or copy a public link with fixture, score, over, simulated label and snapshot sequence. Exclude personal state and tokens. |
| X9 | Language and shortcuts | English and Hindi interface with fallback, shortcut help, jump to score or Ask outside text fields and disable shortcuts in settings. |
| X10 | Data saver | Disable decorative motion, defer charts and images and reduce history prefetch. Keep every live delivery and ordered recovery. |
| X11 | Fan and operator diagnostics | Fans see connection and last update. Admin sees per-instance connections, event lag, queue age, moderation failures and AI coverage without secrets. |

## 11. Engineering design and handoff

Use a pnpm Workspaces and Turborepo monorepo, strict TypeScript and shared contract schemas. Proposed stack is Next.js App Router, Tailwind CSS, shadcn/ui, Radix UI, Motion, Lucide React, Zustand, TanStack Query, React Hook Form and Zod. Use NestJS with Express and native ws, Prisma, PostgreSQL, Redis, BullMQ, provider adapters for Gemini and Groq, Docker and GitHub Actions. Keep secrets server-side. Final provider and hosting plan depend on measured cost, latency and quotas.

```mermaid
flowchart TD
  Fan["Browser and PWA"] --> Proxy["HTTPS and WSS proxy"]
  Proxy --> Web["Next.js"]
  Proxy --> A["API and hub A"]
  Proxy --> B["API and hub B"]
  A <--> DB[("PostgreSQL")]
  B <--> DB
  Sim["Simulator"] --> DB
  DB --> Relay["Outbox relay"]
  Relay --> Redis["Redis Pub/Sub and BullMQ"]
  Redis --> A
  Redis --> B
  Redis --> Jobs["AI and push workers"]
  Jobs --> DB
  Jobs --> Services["Model and push providers"]
```

Ask and chat moderation have bounded synchronous provider paths. Async commentary, summary and push jobs never gate a ball. Prioritize delivery events over background tasks. Use one origin, proxy WebSocket upgrades and disable response buffering on live paths. Put services in a common region with persistent storage, automatic restart, backups and migration rollback plan. Choose a modest always-on paid host if needed. Two processes on one host demonstrate fan-out but share a failure domain. Avoid assuming that owning arrry.in supplies compute. Record hosting and AI spend separately, set alerts and keep capacity available through review.

### 11.1 Repository boundaries

| Location | Owns |
|---|---|
| `apps/web` | Routes, components, hooks, stores, service worker, manifest and icons |
| `apps/api` | REST, auth, WebSocket, snapshot assembly, moderation, Ask and admin |
| `apps/simulator`, `apps/worker` | Writer scheduling, outbox delivery, queue consumers, notification cleanup |
| `packages/database`, `packages/cricket-engine`, `packages/contracts` | Schema, migrations, seed, pure scoring rules, request and event types |
| `packages/ai`, `packages/realtime`, `packages/redis` | Provider interfaces, factual validators, event ordering, cache and rate limiter |
| `packages/ui`, `packages/config`, `packages/logger` | Tokens, reusable controls, validated environment and redacted logs |
| `tests`, `infrastructure`, `docs`, `.github/workflows` | Contract, integration, E2E, load, resilience and AI tests, Docker, proxy, monitoring, reports and CI |

### 11.2 Data model

| Tables | Essential relationships and constraints |
|---|---|
| users, sessions | Unique normalized email, role, password hash, user-linked hashed refresh sessions, expiry and revocation |
| teams, players | Team roster, player IDs, roles and simulation traits |
| matches, match_cycles, match_state | Stable public match ID, distinct cycle and result, one current locked state with lastSeq, due time and window |
| innings, overs, balls | Unique cycle and innings number, unique over per innings, append-only unique (matchId, seq), participant IDs, attempt, legality, runs, extras, wicket, shot and score snapshot |
| batting_stats, bowling_stats, partnerships | Per innings and player or pair segment, rebuildable from delivery events |
| predictions, leaderboard_entries | Unique (userId, cycleId, innings, over), bucket, outcome and points, unique (cycleId, userId) aggregate |
| chat_messages, moderation_logs | Approved match messages indexed by match, time and ID, separate report and decision records |
| commentaries, innings_summaries, ask_history | Unique ball commentary and unique innings summary with generation state, optional private question records with scope and evidence |
| push_subscriptions, notification_deliveries | User and device subscription, match preferences, unique (subscriptionId, ballId) delivery record |
| outbox_events, admin_audit_logs | Durable event key, type, payload, attempt count and publish status, admin actor, action and timestamp |

Index ball replay by match and sequence, standings by cycle and ranking keys and jobs by pending state. Store UTC timestamps, present local time. PostgreSQL is authoritative. Redis accelerates fan-out and rate limiting. Do not truncate demo history during review. Separate private data from offline caches and sanitize reports.

### 11.3 Walkthrough trade-offs

- **Reconnect** — Demonstrate a lost network during over transition and replay across hubs. Explain watermark, buffering, gap fill and idempotent apply.
- **Grounding** — Compare answer evidence to the scorecard, show a refusal and deliberately delay a model while scoring continues.
- **100,000 fans** — At 1 KB per event every 2.5 seconds, ball traffic alone is about 40 MB/s before overhead. Measure egress, event-loop delay, slow-client backlog, reconnect reads and chat amplification first. Partition gateways by match and region, serialize once, cache snapshots, bound buffers, batch ranks, shard high-volume chat and scale workers independently. Generate once per ball. Do not claim this scale was tested without results.

## 12. Verification plan

Use Vitest for pure logic, Supertest for REST, real PostgreSQL and Redis for integration, Playwright for browser journeys and a raw ws harness plus k6 for load. Run lint, type checks, migrations on empty DB, deterministic tests, contract checks, production builds and secret scanning in CI. Run live provider smoke tests with protected credentials. Distinguish mocked, local and public results.

### 12.1 Release gates

- [ ] **T1 Contract** — Exercise every required path from a clean external session. Check status, body, content type, query semantics, token use, direct WebSocket handshake and exact tool identifiers if provided. Test invalid IDs, empty history, invalid inputs and isolation with a second fixture.
- [ ] **T2 Scoring** — Seed boundaries, strike changes, wides, no-balls, byes, free hits, wicket on final ball, tenth wicket, winning wide, tie, innings switch, loop and competing writers. Rebuild score from raw events and compare each snapshot.
- [ ] **T3 Distribution** — Open 50 independent public sockets across both hubs from a recent cursor for 10 minutes. Establish a common start and end watermark. Compare each client against persisted balls. Require all expected pairs, zero duplicate, missing or reversed deliveries, every live delay strictly below 1,000 ms and normal delivery gaps at most 3 seconds. Internal targets are p95 below 250 ms and max below 800 ms.
- [ ] **T4 Measurement** — Record event creation and receipt times with synchronized clocks and documented skew bounds, region, build SHA, client count, hub IDs, sample count, min, mean, p50, p95, p99, max, CPU, memory and failure rows. If clock uncertainty crosses the limit, rerun. Never count old replay latency as live latency or ignore a missing ball in percentile calculations.
- [ ] **T5 Recovery** — Disconnect for 30 seconds, reconnect to the other hub, generate a ball mid-replay, cross a cycle, interrupt Redis, restart API and simulator, test stalled consumer and verify exact ordered recovery. Report outage durations separately.
- [ ] **T6 Concurrency** — Race picks from both hubs against lock, test all nine outcomes, duplicate settlement, partial final over, tied ranking and accuracy. Verify a second fan receives rank updates without reload.
- [ ] **T7 Chat and identity** — Check two isolated sessions, blocked role escalation, expired JWT, admin versus fan simulation, repeated signup, abuse 422, sixth attempt 429 across instances, expired window, Unicode and malicious markup. Rejected content must be absent in every client.
- [ ] **T8 AI** — Trace every generated line in a completed cycle, test refusal, injection, missing data, contradictory user claims and delayed providers. Verify exactly three grounded highlights on both innings. Measure generation delay, fallback count, backlog and moderation decisions.
- [ ] **T9 Product** — Test all three bonuses on deployed build, keyboard and screen reader, mobile layout, throttled network, no-storage mode, stale UI and incognito deep links. Save browser and device evidence.
- [ ] **T10 Submission** — Clone public repo without credentials, follow README from scratch, inspect CI, scan all Git history, compare deployed SHA, verify links and rerun public smoke tests after final deploy.

Extended testing where capacity permits includes 10 clients for 2 minutes, 100 for 15 minutes, 500 for 10 minutes, 100 reconnecting clients for 5 minutes and 50 for a one-hour soak. Run only against controlled environments. Prioritize T1–T10 over test volume. Planning targets are 25 auth, 15 roles, 80 engine, 30 simulation, 40 socket, 25 reconnect, 40 prediction, 20 ranking, 25 chat, 35 moderation, 60 grounding, 25 commentary, 15 push, 15 offline, 30 contract and 30 E2E cases, 510 overall.

## 13. Five-day delivery plan

All dates are December 2026 in IST. Make meaningful public commits on **each of 23, 24, 25, 26 and 27 December**. Preserve genuine timestamps and visible history. Push reviewed work daily. Do not backdate, fabricate activity or squash away the five-day record. Coordinate Codex, Antigravity and Claude through shared contracts, separate branches and a single integration owner. Log actual contributions only.

| Day | Build and integration | Evidence before closing the day |
|---|---|---|
| Wed 23 | Publish PRD, shared schemas, wireframes, repository safeguards, monorepo, CI, Docker, initial migrations, auth and minimal continuous delivery path. Check domain, hosting, AI budget and missing tool list. | First public commits, secret scan, health, stored ball and live socket smoke test |
| Thu 24 | Finish engine and simulator, two hubs, Redis recovery, mobile scoreboard, scorecard, commentary queue, prediction and settlement transactions. Deploy early. | Public replay and 50-client baseline, scoring and race tests |
| Fri 25 | Complete chat, moderation, Ask, summaries, leaderboard and profile. Integrate push, offline shell and voice early enough for device fixes. | Two-browser demo, live model evidence, first bonus tests |
| Sat 26 | Complete bonus flows, admin, charts and extras. Run accessibility, resilience, real-device, incognito, long-run and public latency checks. Draft documentation. | Release candidate, issue list, screenshots, logs and actual feature matrix |
| Sun 27 | Fix failed gates first. Freeze features by noon. Rerun public gates by 2 PM, finalize docs and walkthrough by 4 PM, target submission by 5 PM. | Final meaningful commit, deployed SHA, public links and submission receipt before 6 PM |

**Schedule risk.** The first day is partial. Start visible history today. If behind, preserve submission integrity, all mandatory flows, G1/G2 and bonuses. Defer unfinished X features first, document each gap and remove dead controls. Never replace a failing feature with staged results.

## 14. S · Submission checklist

- [ ] **Public repository** with root `PRD.md`, `README.md`, `ARCHITECTURE.md`, `.env.example`, lockfile, migrations, deterministic seed, tests, CI, license decision and meaningful commits across all five dates.
- [ ] **No secrets anywhere in history.** Ignore local env files, private keys, database dumps and recordings with credentials before the first commit. Use secret injection and pre-commit plus CI scanning. Inspect all refs, tags, logs, screenshots and built client assets. On exposure revoke and rotate immediately, remediate history and verify before submission.
- [ ] **README.md** includes public URL, repository, API and WebSocket URLs, prerequisites and pinned versions, clean install, one-command startup, env setup, database migration and seed, dev and production runs, test commands, public demo login instructions, feature status by M/G/B/X, limitations, troubleshooting, test evidence and AI usage log.
- [ ] **Test logins** use deliberately public sandbox-only fan accounts with no private data, privileges or reused password. Provide fresh signup as fallback. Document local admin creation and a separate private evaluator access procedure if needed. Never publish a production admin password or bearer token.
- [ ] **.env.example** contains placeholders and descriptions for public origin, allowed origins, database and Redis URLs, JWT signing and refresh settings, provider keys and model IDs, simulator interval, VAPID public/private keys and contact, limits, worker concurrency and logging. Validate required configuration on startup.
- [ ] **AI usage log** records date, actual tool/model, task, affected files, human review, corrections and verification. Cover development assistance separately from runtime AI. Include sanitized prompts or summaries, provider failure policy and known limitations. No invented entries.
- [ ] **ARCHITECTURE.md** includes deployed diagram, data model with keys and indexes, sequence and replay diagram, prediction locking, moderation and grounding flows, simulator ownership, queue failures, trade-offs, deployment topology and 100,000-fan discussion.
- [ ] **Supporting evidence** includes OpenAPI/Swagger and raw WebSocket examples, scoring rules, AI guardrails, load and reconnect report, test logs, accessibility and Lighthouse findings, device proof for each bonus, deployment and rollback guide, known limitations and short walkthrough or recording. Keep supporting references in docs and link from README.
- [ ] **Incognito** opens the exact live link with no platform authentication, prior cookie, extension, consent prerequisite, API key prompt or manual wake-up. Confirm two consecutive live balls, deep-link reload, guest Ask, fresh signup, chat and prediction. Verify the repo opens signed out.
- [ ] **Final walkthrough** demonstrates phone-first score, network catch-up, locked prediction and live ranking, chat rejection, verified answer plus refusal, innings summary, push, offline reopen, voice, admin denial, performance evidence and scale trade-offs.

**Release decision.** Attach pass, fail or unverified status, evidence path, tested commit and timestamp to each gate. Report any exception explicitly. The score is an evaluation target, never a substitute for measured behavior.
