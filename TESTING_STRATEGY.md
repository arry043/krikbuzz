# Krikbuzz Live — Testing strategy

**23 December 2026 · v1.0 · Target release 27 December, 6 PM IST**

**Status — 510 planned cases across 16 suites. No application execution is claimed.** The catalogue defines verification work for [PRD.md](./PRD.md), [API_CONTRACT.md](./API_CONTRACT.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) and [UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md). The release gates below add operational checks beyond the counted cases.

## 1. Release decision

| Gate | Suites | Required evidence |
|---|---|---|
| T1 Interfaces | API, AUTH, ROLE | All 11 exact method/path pairs on the public origin including native upgrade. Validate field names, types, auth, headers and error bodies against the contract. |
| T2 Scoring | ENG, SIM | Replay reproduces score, participants, extras, wickets and result across two complete cycles. No normal inter-ball gap above 3 s. |
| T3–T4 Distribution | WS | Public 50-client report meeting every threshold in section 3. Two hub IDs represented. |
| T5 Recovery | REC | Ordered capture through disconnect, restart, overlapping replay and match loop. |
| T6 Competition | PICK, RANK | Transaction race results and rankings on a second connected client. |
| T7 Community | CHAT, MOD, ROLE | Two isolated sessions, shared throttle, 422 and no rejected broadcast. |
| T8 AI | ASK, AI, MOD | Evidence audit, live provider samples, timeout isolation and summary verification. |
| T9 Product | UX, PUSH, PWA | Real supported device recordings of all three bonuses, accessibility and incognito checks. |
| T10 Submission | Cross-suite | Fresh public clone, CI and final public smoke tests for deployed SHA, verified README and architecture. |

Use PASS, FAIL, BLOCKED or NOT RUN per case. Only PASS satisfies a gate. Keep the 100-client extension separate from the evaluator’s 50-client requirement. Treat any missing core flow, score corruption, unauthorized action, lost delivery, exposed credential or fabricated fact as release blocking. Record unmet bonus or optional targets explicitly. Do not infer marks from pass counts.

**Evidence row** — case ID, UTC time, commit SHA, environment, seed, expected, observed, verdict, artifact path and issue ID. Keep first failures when rerunning. After fixes run the failed case, adjacent cases and the whole affected suite. Redact credentials, subscription URLs, private messages and personal identifiers before publishing.

## 2. Reproducible environments

1. **Local and CI.** Pin dependencies. Provision isolated PostgreSQL and Redis, apply migrations including the SQL supplement, run seed twice and confirm no reset. Use Vitest for the pure engine, Supertest for routes, raw ws for protocol and Playwright for workflows. Use deterministic fake provider responses for failures. Never mistake mocked results for live AI evidence.
2. **Integration.** Run two API processes behind the proxy with an active simulator and workers. Route controlled clients to each process. Use independent database connections and a synchronization barrier for simultaneous writes. No artificial sleeps to decide lock ownership. Run destructive recovery scenarios on disposable infrastructure.
3. **Fixtures.** Seed demo and a second match, guest, fan A, fan B, restricted fan and admin. Freeze time only for deterministic tests. Use unique synthetic accounts and separate Redis namespaces per run. A successful authenticated request uses a valid fan unless marked admin. Reset throttles between unrelated cases.
4. **Golden data.** Start reducer cases at the stated legal count with prior dots, a valid pair and no existing extras. Independently compute rates from raw integers. Preserve timed fixtures for 145/4 after 15.5, a wide and a legal six. For a new cycle use the first innings. For an aggregate comparison retain an immutable copy of the source deliveries.
5. **Public evaluation.** Use real time, production TLS, genuine browser sessions, live providers and disposable low-privilege accounts. Observe the continuous demo without resetting data or exposing test-only controls. Confirm the deployed revision matches the tested build.

## 3. Evaluator rehearsal and measurement

**Canonical run.** Open 50 independent native WebSockets against the public host for 10 minutes after warm-up. Retrieve snapshot lastSeq and connect each client to `/ws?matchId=demo&since=<seq>`. Wait for sync_complete on all clients, verify both hubs from sanitized server logs and capture the common database watermark S. At ten minutes capture E and keep readers active for late receipts. Use the raw ordered frames before client deduplication. Record disconnects. A dropped connection invalidates a clean continuous run and must be reported.

- Build the expected sequence list from the primary for S < seq ≤ E. Cross-check REST and verify contiguity and generation cadence separately. Never use one client as the reference. Count only ball frames. Each client needs each seq exactly once in order. Expected pairs = 50 × (E − S). For 240 deliveries expect 12,000 receipts. A quiet or empty interval fails.
- Record client ID, hub, match, cycle, seq, server timestamp before commit and receipt at the WS callback. Synchronize clocks, estimate offset and uncertainty before and after. With offset defined as client clock minus server clock, corrected latency = receipt − timestamp − offset. Add uncertainty for the conservative upper bound. Impossible negative values beyond uncertainty or excessive clock drift require a new measurement.
- Require zero missing, duplicate, out-of-order or foreign-match balls. Every upper bound must be strictly below 1,000 ms. Report minimum, mean, p50, p95, p99, maximum, slowest pair, region, time, CPU, memory, egress, event-loop lag and relay delay. Internal objectives are p95 below 250 ms and maximum below 800 ms. Percentiles cannot excuse individual failures.
- **Recovery run.** Separate replay from live latency. Disconnect at 120, buffer 126 during replay of 121–125 and assert 121–126 exactly once. In a second run interrupt Redis, kill the relay after publication and restart the simulator. Check outbox recovery, no duplicate scoring and database watermark reconciliation. Stall one reader to exercise bounded backpressure without slowing healthy sockets.
- **Additional authorized capacity runs.** Smoke 10 clients for 2 minutes, 100 for 15 minutes, 500 for 10 minutes, 100 reconnecting for 5 minutes and 50 for one hour. Run extended stress in an isolated equivalent deployment. Report separately from the public gate. At 100,000 fans discuss burst egress, slow readers and reconnect reads as estimates only.

## 4. AI, product and delivery controls

**Grounding oracle.** Prepare hand-reviewed question variants for each language and intent. Include tied leaders, one run-out, a wide, a no-ball, an incomplete over and a chase. Construct independent expected facts from the frozen ledger. Use the actual read watermark captured in test instrumentation. In changing-state cases force the transition after the read. Compare names, quantities, units, time scope and ties. Accept equivalent wording. Reject any invented claim even if the main number is right. Verify zero unsupported numbers and report correct answers, incorrect refusals and unsupported requests separately.

**Moderation and generation.** Use a labelled private corpus with one sample per MOD category and language. Reset quotas or isolate accounts. Review false positives and negatives separately. Verify no blocked message appears in either hub or history. Run a complete cycle, drain jobs within a recorded observation period and compare unique validated AI lines to total attempts including extras. Pending templates count as incomplete. Require exactly three distinct evidence-backed highlights per innings. Record provider, model, timeout, queue lag and fallback usage.

**Browser and device matrix.** Run Chromium, WebKit and Firefox where available. Test phone landscape, keyboard navigation, zoom, offline restart and consent denial. Verify real background wicket push, installed offline restart and spoken Ask on supported hardware. Document OS, device, browser, provider permissions and screen recording. Automated accessibility scans supplement manual keyboard, focus, contrast, motion and screen reader checks. Include screenshots of an error, empty panel, stale score and restored live state.

**Delivery schedule.** On every public workday from 23–27 December preserve meaningful commits. Run lint, types, build, migration, deterministic suites and secret scanning on pull requests. Rehearse deployed tests by 26 December. On 27 December freeze features by noon IST, rerun critical gates by 2 PM, finalize evidence by 4 PM and target submission by 5 PM. Confirm signed-out repo and live link, setup from a clean clone, .env.example placeholders, fan test login, actual feature status, AI usage log and architecture diagrams. Scan all Git history and artifacts for secrets. Record any missing evaluator tool-name list as unresolved until checked against the portal.

## 5. Suite inventory

| ID | Scope | Execution | Cases |
|---|---|---|---:|
| AUTH | Authentication | Supertest + PostgreSQL | 25 |
| ROLE | Authorization | Supertest | 15 |
| ENG | Scoring reducer | Vitest | 80 |
| SIM | Continuous demo | Integration + controlled clock | 30 |
| WS | Live distribution | Native ws + PostgreSQL | 40 |
| REC | Reconnect and replay | Native ws + fault injection | 25 |
| PICK | Predictions | Concurrent database integration | 40 |
| RANK | Leaderboard | Integration | 20 |
| CHAT | Fan chat | Supertest + Redis + ws | 25 |
| MOD | AI moderation | Provider fixtures + live review | 35 |
| ASK | Grounded answers | Seeded evidence + model evaluations | 60 |
| AI | Commentary and summaries | Worker integration | 25 |
| PUSH | Wicket notifications | Device + service worker | 15 |
| PWA | Offline scorecard | Playwright + installed device | 15 |
| API | Contract | HTTP + raw WebSocket | 30 |
| UX | End-to-end and voice | Playwright + manual | 30 |

## 6. Case catalogue

Each row starts unexecuted. Reset fixtures between cases unless the row describes a sequence. The suite defines the test environment.

### AUTH · Authentication

| ID | Exercise | Expected result |
|---|---|---|
| AUTH-001 | Fresh signup | 201 session and hashed password |
| AUTH-002 | Mixed case email | stored lowercase |
| AUTH-003 | Whitespace around email | trimmed |
| AUTH-004 | Repeat signup | 409 EMAIL_TAKEN |
| AUTH-005 | Two simultaneous signups | one account and one conflict |
| AUTH-006 | Malformed email | 400 |
| AUTH-007 | Blank name | 400 |
| AUTH-008 | Name 50 characters | 201 |
| AUTH-009 | Name 51 characters | 400 |
| AUTH-010 | Password 7 characters | 400 |
| AUTH-011 | Password 8 characters | 201 |
| AUTH-012 | Password 128 characters | 201 |
| AUTH-013 | Password 129 characters | 400 |
| AUTH-014 | Password with trailing space | trimmed variant fails login |
| AUTH-015 | Correct login | 200 and token |
| AUTH-016 | Wrong password | 401 INVALID_CREDENTIALS |
| AUTH-017 | Unknown email | same generic 401 |
| AUTH-018 | Expired access | 401 |
| AUTH-019 | Valid refresh | rotate cookie and access token |
| AUTH-020 | Reuse old refresh | 401 revoke family |
| AUTH-021 | Logout | 204 and cookie cleared |
| AUTH-022 | Refresh after logout | 401 |
| AUTH-023 | Foreign origin on refresh | denied |
| AUTH-024 | Login cookie | Secure HttpOnly SameSite Lax |
| AUTH-025 | Failed login burst above configured quota | 429 |

### ROLE · Authorization

| ID | Exercise | Expected result |
|---|---|---|
| ROLE-001 | Signup role admin | 400 no escalation |
| ROLE-002 | Patch role admin | 400 unchanged |
| ROLE-003 | Guest simulate | 401 |
| ROLE-004 | Fan simulate | 403 |
| ROLE-005 | Admin simulate | 200 one committed attempt |
| ROLE-006 | Fan malformed simulate options | 403 before validation |
| ROLE-007 | Guest chat | 401 |
| ROLE-008 | Guest predict | 401 |
| ROLE-009 | Guest history | 401 |
| ROLE-010 | Restricted fan posts | 403 |
| ROLE-011 | Fan removes message | 403 |
| ROLE-012 | Admin removes message | 204 audit and tombstone |
| ROLE-013 | Guest leaderboard | 200 public fields only |
| ROLE-014 | Guest Ask below quota | 200 |
| ROLE-015 | Fan B reads own picks | no picks of fan A |

### ENG · Scoring reducer

| ID | Exercise | Expected result |
|---|---|---|
| ENG-001 | First innings 0/0 after 0 legal · dot | 0/0 at 0.1, CRR 0.00 |
| ENG-002 | First innings 0/0 after 0 legal · single | 1/0 at 0.1, CRR 6.00 |
| ENG-003 | First innings 0/0 after 0 legal · two | 2/0 at 0.1, CRR 12.00 |
| ENG-004 | First innings 0/0 after 0 legal · three | 3/0 at 0.1, CRR 18.00 |
| ENG-005 | First innings 0/0 after 0 legal · four | 4/0 at 0.1, CRR 24.00 |
| ENG-006 | First innings 0/0 after 0 legal · six | 6/0 at 0.1, CRR 36.00 |
| ENG-007 | First innings 0/0 after 0 legal · wide | 1/0 at 0.0, CRR undefined |
| ENG-008 | First innings 0/0 after 0 legal · no-ball plus four | 5/0 at 0.0, CRR undefined |
| ENG-009 | First innings 0/0 after 0 legal · two byes | 2/0 at 0.1, CRR 12.00 |
| ENG-010 | First innings 0/0 after 0 legal · leg bye | 1/0 at 0.1, CRR 6.00 |
| ENG-011 | First innings 0/0 after 5 legal · dot | 0/0 at 1.0, CRR 0.00 |
| ENG-012 | First innings 0/0 after 5 legal · single | 1/0 at 1.0, CRR 1.00 |
| ENG-013 | First innings 0/0 after 5 legal · two | 2/0 at 1.0, CRR 2.00 |
| ENG-014 | First innings 0/0 after 5 legal · three | 3/0 at 1.0, CRR 3.00 |
| ENG-015 | First innings 0/0 after 5 legal · four | 4/0 at 1.0, CRR 4.00 |
| ENG-016 | First innings 0/0 after 5 legal · six | 6/0 at 1.0, CRR 6.00 |
| ENG-017 | First innings 0/0 after 5 legal · wide | 1/0 at 0.5, CRR 1.20 |
| ENG-018 | First innings 0/0 after 5 legal · no-ball plus four | 5/0 at 0.5, CRR 6.00 |
| ENG-019 | First innings 0/0 after 5 legal · two byes | 2/0 at 1.0, CRR 2.00 |
| ENG-020 | First innings 0/0 after 5 legal · leg bye | 1/0 at 1.0, CRR 1.00 |
| ENG-021 | First innings 0/0 after 6 legal · dot | 0/0 at 1.1, CRR 0.00 |
| ENG-022 | First innings 0/0 after 6 legal · single | 1/0 at 1.1, CRR 0.86 |
| ENG-023 | First innings 0/0 after 6 legal · two | 2/0 at 1.1, CRR 1.71 |
| ENG-024 | First innings 0/0 after 6 legal · three | 3/0 at 1.1, CRR 2.57 |
| ENG-025 | First innings 0/0 after 6 legal · four | 4/0 at 1.1, CRR 3.43 |
| ENG-026 | First innings 0/0 after 6 legal · six | 6/0 at 1.1, CRR 5.14 |
| ENG-027 | First innings 0/0 after 6 legal · wide | 1/0 at 1.0, CRR 1.00 |
| ENG-028 | First innings 0/0 after 6 legal · no-ball plus four | 5/0 at 1.0, CRR 5.00 |
| ENG-029 | First innings 0/0 after 6 legal · two byes | 2/0 at 1.1, CRR 1.71 |
| ENG-030 | First innings 0/0 after 6 legal · leg bye | 1/0 at 1.1, CRR 0.86 |
| ENG-031 | First innings 0/0 after 88 legal · dot | 0/0 at 14.5, CRR 0.00 |
| ENG-032 | First innings 0/0 after 88 legal · single | 1/0 at 14.5, CRR 0.07 |
| ENG-033 | First innings 0/0 after 88 legal · two | 2/0 at 14.5, CRR 0.13 |
| ENG-034 | First innings 0/0 after 88 legal · three | 3/0 at 14.5, CRR 0.20 |
| ENG-035 | First innings 0/0 after 88 legal · four | 4/0 at 14.5, CRR 0.27 |
| ENG-036 | First innings 0/0 after 88 legal · six | 6/0 at 14.5, CRR 0.40 |
| ENG-037 | First innings 0/0 after 88 legal · wide | 1/0 at 14.4, CRR 0.07 |
| ENG-038 | First innings 0/0 after 88 legal · no-ball plus four | 5/0 at 14.4, CRR 0.34 |
| ENG-039 | First innings 0/0 after 88 legal · two byes | 2/0 at 14.5, CRR 0.13 |
| ENG-040 | First innings 0/0 after 88 legal · leg bye | 1/0 at 14.5, CRR 0.07 |
| ENG-041 | First innings 0/0 after 119 legal · dot | 0/0 at 20.0, CRR 0.00 |
| ENG-042 | First innings 0/0 after 119 legal · single | 1/0 at 20.0, CRR 0.05 |
| ENG-043 | First innings 0/0 after 119 legal · two | 2/0 at 20.0, CRR 0.10 |
| ENG-044 | First innings 0/0 after 119 legal · three | 3/0 at 20.0, CRR 0.15 |
| ENG-045 | First innings 0/0 after 119 legal · four | 4/0 at 20.0, CRR 0.20 |
| ENG-046 | First innings 0/0 after 119 legal · six | 6/0 at 20.0, CRR 0.30 |
| ENG-047 | First innings 0/0 after 119 legal · wide | 1/0 at 19.5, CRR 0.05 |
| ENG-048 | First innings 0/0 after 119 legal · no-ball plus four | 5/0 at 19.5, CRR 0.25 |
| ENG-049 | First innings 0/0 after 119 legal · two byes | 2/0 at 20.0, CRR 0.10 |
| ENG-050 | First innings 0/0 after 119 legal · leg bye | 1/0 at 20.0, CRR 0.05 |
| ENG-051 | Single mid-over | swap ends |
| ENG-052 | Double mid-over | same striker |
| ENG-053 | Odd run on sixth | same striker next over |
| ENG-054 | Dot on sixth | swap ends |
| ENG-055 | Penalty wide only | no swap |
| ENG-056 | Wide plus run | swap ends |
| ENG-057 | No-ball | free hit active |
| ENG-058 | Free hit then wide | carry free hit |
| ENG-059 | Free hit then legal dot | clear free hit |
| ENG-060 | Free hit caught | no catch dismissal |
| ENG-061 | Free hit run-out | count wicket |
| ENG-062 | No-ball bowled | no dismissal |
| ENG-063 | Wide stumping without free hit | count wicket without legal ball |
| ENG-064 | Run-out | no bowler credit |
| ENG-065 | Caught | bowler credited |
| ENG-066 | Bye | exclude bowler charge |
| ENG-067 | Leg bye | exclude bowler charge |
| ENG-068 | No-ball plus six | seven team six batter |
| ENG-069 | Wide | no batter ball faced |
| ENG-070 | Six dots | maiden |
| ENG-071 | Wicket | new partnership |
| ENG-072 | Ten wickets | innings closes |
| ENG-073 | Target reached on wide | victory without legal increment |
| ENG-074 | Final chase tied | tie |
| ENG-075 | Need 12 from 8 | RRR 9.00 |
| ENG-076 | Batter 30 off 20 | SR 150 |
| ENG-077 | Bowler 20 off 15 legal | economy 8 |
| ENG-078 | Zero balls faced | undefined strike rate |
| ENG-079 | 145/4 at 15.5 plus wide then six | 152/4 at 16.0 |
| ENG-080 | Two wickets in separate overs | two ordered fall entries |

### SIM · Continuous demo

| ID | Exercise | Expected result |
|---|---|---|
| SIM-001 | First innings · tick with no viewers | one delivery persisted |
| SIM-002 | First innings · two due workers | one scheduled commit |
| SIM-003 | First innings · restart before due time | no early ball |
| SIM-004 | First innings · rollback before commit | no cursor advance |
| SIM-005 | First innings · retry same seed after rollback | identical outcome |
| SIM-006 | First innings · admin advance | one ball and due time moved |
| SIM-007 | First innings · checkpoint rebuild | identical score and strike |
| SIM-008 | First innings · outbox inspect | ball and commentary jobs committed |
| SIM-009 | First innings · reseed existing demo | unchanged progress |
| SIM-010 | First innings · 60 normal ticks | max gap 3 s |
| SIM-011 | Chase with distant target · tick with no viewers | one delivery persisted |
| SIM-012 | Chase with distant target · two due workers | one scheduled commit |
| SIM-013 | Chase with distant target · restart before due time | no early ball |
| SIM-014 | Chase with distant target · rollback before commit | no cursor advance |
| SIM-015 | Chase with distant target · retry same seed after rollback | identical outcome |
| SIM-016 | Chase with distant target · admin advance | one ball and due time moved |
| SIM-017 | Chase with distant target · checkpoint rebuild | identical score and strike |
| SIM-018 | Chase with distant target · outbox inspect | ball and commentary jobs committed |
| SIM-019 | Chase with distant target · reseed existing demo | unchanged progress |
| SIM-020 | Chase with distant target · 60 normal ticks | max gap 3 s |
| SIM-021 | New cycle · tick with no viewers | one delivery persisted |
| SIM-022 | New cycle · two due workers | one scheduled commit |
| SIM-023 | New cycle · restart before due time | no early ball |
| SIM-024 | New cycle · rollback before commit | no cursor advance |
| SIM-025 | New cycle · retry same seed after rollback | identical outcome |
| SIM-026 | New cycle · admin advance | one ball and due time moved |
| SIM-027 | New cycle · checkpoint rebuild | identical score and strike |
| SIM-028 | New cycle · outbox inspect | ball and commentary jobs committed |
| SIM-029 | New cycle · reseed existing demo | unchanged progress |
| SIM-030 | New cycle · 60 normal ticks | max gap 3 s |

### WS · Live distribution

| ID | Exercise | Expected result |
|---|---|---|
| WS-001 | One socket A · first frame of type ball | valid JSON integer seq |
| WS-002 | One socket A · 100 consecutive balls | each expected pair exactly once |
| WS-003 | One socket A · live timing | every upper bound below 1000 ms |
| WS-004 | One socket A · other match publishes | no other match event |
| WS-005 | One socket A · duplicate publication | one visible delivery |
| WS-006 | One socket A · delayed commentary | score unaffected |
| WS-007 | One socket A · new innings | cursor increases |
| WS-008 | One socket A · cycle loop | cursor increases across reset |
| WS-009 | One socket A · disconnect one reader | socket reclaimed |
| WS-010 | One socket A · healthy connection idle between balls | ping answered and no spurious close |
| WS-011 | One socket B · first frame of type ball | valid JSON integer seq |
| WS-012 | One socket B · 100 consecutive balls | each expected pair exactly once |
| WS-013 | One socket B · live timing | every upper bound below 1000 ms |
| WS-014 | One socket B · other match publishes | no other match event |
| WS-015 | One socket B · duplicate publication | one visible delivery |
| WS-016 | One socket B · delayed commentary | score unaffected |
| WS-017 | One socket B · new innings | cursor increases |
| WS-018 | One socket B · cycle loop | cursor increases across reset |
| WS-019 | One socket B · disconnect one reader | socket reclaimed |
| WS-020 | One socket B · healthy connection idle between balls | ping answered and no spurious close |
| WS-021 | Two hubs 50 clients · first frame of type ball | valid JSON integer seq |
| WS-022 | Two hubs 50 clients · 100 consecutive balls | each expected pair exactly once |
| WS-023 | Two hubs 50 clients · live timing | every upper bound below 1000 ms |
| WS-024 | Two hubs 50 clients · other match publishes | no other match event |
| WS-025 | Two hubs 50 clients · duplicate publication | one visible delivery |
| WS-026 | Two hubs 50 clients · delayed commentary | score unaffected |
| WS-027 | Two hubs 50 clients · new innings | cursor increases |
| WS-028 | Two hubs 50 clients · cycle loop | cursor increases across reset |
| WS-029 | Two hubs 50 clients · disconnect one reader | socket reclaimed |
| WS-030 | Two hubs 50 clients · healthy connection idle between balls | ping answered and no spurious close |
| WS-031 | Two hubs 100 clients (extension) · first frame of type ball | valid JSON integer seq |
| WS-032 | Two hubs 100 clients (extension) · 100 consecutive balls | each expected pair exactly once |
| WS-033 | Two hubs 100 clients (extension) · live timing | every upper bound below 1000 ms |
| WS-034 | Two hubs 100 clients (extension) · other match publishes | no other match event |
| WS-035 | Two hubs 100 clients (extension) · duplicate publication | one visible delivery |
| WS-036 | Two hubs 100 clients (extension) · delayed commentary | score unaffected |
| WS-037 | Two hubs 100 clients (extension) · new innings | cursor increases |
| WS-038 | Two hubs 100 clients (extension) · cycle loop | cursor increases across reset |
| WS-039 | Two hubs 100 clients (extension) · disconnect one reader | socket reclaimed |
| WS-040 | Two hubs 100 clients (extension) · healthy connection idle between balls | ping answered and no spurious close |

### REC · Reconnect and replay

| ID | Exercise | Expected result |
|---|---|---|
| REC-001 | Same hub · resume at H minus 5 | exactly five historical balls before next live |
| REC-002 | Same hub · inject H+1 during replay | H+1 follows H once |
| REC-003 | Same hub · drop for 30 seconds | all persisted attempts recovered |
| REC-004 | Same hub · reconnect after incomplete replay | continue from last applied cursor |
| REC-005 | Same hub · resume with more than one page | all pages in order no truncation |
| REC-006 | Other hub · resume at H minus 5 | exactly five historical balls before next live |
| REC-007 | Other hub · inject H+1 during replay | H+1 follows H once |
| REC-008 | Other hub · drop for 30 seconds | all persisted attempts recovered |
| REC-009 | Other hub · reconnect after incomplete replay | continue from last applied cursor |
| REC-010 | Other hub · resume with more than one page | all pages in order no truncation |
| REC-011 | Redis restart · resume at H minus 5 | exactly five historical balls before next live |
| REC-012 | Redis restart · inject H+1 during replay | H+1 follows H once |
| REC-013 | Redis restart · drop for 30 seconds | all persisted attempts recovered |
| REC-014 | Redis restart · reconnect after incomplete replay | continue from last applied cursor |
| REC-015 | Redis restart · resume with more than one page | all pages in order no truncation |
| REC-016 | API restart · resume at H minus 5 | exactly five historical balls before next live |
| REC-017 | API restart · inject H+1 during replay | H+1 follows H once |
| REC-018 | API restart · drop for 30 seconds | all persisted attempts recovered |
| REC-019 | API restart · reconnect after incomplete replay | continue from last applied cursor |
| REC-020 | API restart · resume with more than one page | all pages in order no truncation |
| REC-021 | Cycle transition · resume at H minus 5 | exactly five historical balls before next live |
| REC-022 | Cycle transition · inject H+1 during replay | H+1 follows H once |
| REC-023 | Cycle transition · drop for 30 seconds | all persisted attempts recovered |
| REC-024 | Cycle transition · reconnect after incomplete replay | continue from last applied cursor |
| REC-025 | Cycle transition · resume with more than one page | all pages in order no truncation |

### PICK · Predictions

| ID | Exercise | Expected result |
|---|---|---|
| PICK-001 | Pick 0-5, completed over total 0 | 10 points |
| PICK-002 | Pick 0-5, completed over total 5 | 10 points |
| PICK-003 | Pick 0-5, completed over total 6 | 3 points |
| PICK-004 | Pick 0-5, completed over total 10 | 3 points |
| PICK-005 | Pick 0-5, completed over total 11 | 0 points |
| PICK-006 | Pick 0-5, completed over total 36 | 0 points |
| PICK-007 | Pick 6-10, completed over total 0 | 3 points |
| PICK-008 | Pick 6-10, completed over total 5 | 3 points |
| PICK-009 | Pick 6-10, completed over total 6 | 10 points |
| PICK-010 | Pick 6-10, completed over total 10 | 10 points |
| PICK-011 | Pick 6-10, completed over total 11 | 3 points |
| PICK-012 | Pick 6-10, completed over total 36 | 3 points |
| PICK-013 | Pick 11+, completed over total 0 | 0 points |
| PICK-014 | Pick 11+, completed over total 5 | 0 points |
| PICK-015 | Pick 11+, completed over total 6 | 3 points |
| PICK-016 | Pick 11+, completed over total 10 | 3 points |
| PICK-017 | Pick 11+, completed over total 11 | 10 points |
| PICK-018 | Pick 11+, completed over total 36 | 10 points |
| PICK-019 | Valid upcoming over | 201 pending |
| PICK-020 | Current started over | 409 |
| PICK-021 | Past over | 409 |
| PICK-022 | Skip upcoming over | 409 |
| PICK-023 | Wrong cycle guard | 409 STALE_CYCLE |
| PICK-024 | Over zero | 400 |
| PICK-025 | Over 21 | 400 |
| PICK-026 | Innings three | 400 |
| PICK-027 | Unknown bucket | 400 |
| PICK-028 | String over | 400 |
| PICK-029 | Duplicate same pick | 409 |
| PICK-030 | Duplicate changed pick | 409 no edit |
| PICK-031 | Two concurrent hubs | one pick |
| PICK-032 | Two fans same over | both accepted |
| PICK-033 | First wide locks | 409 after wide |
| PICK-034 | First no-ball locks | 409 after no-ball |
| PICK-035 | Pick owns lock first | accepted before delivery |
| PICK-036 | Writer owns lock first | reject after commit |
| PICK-037 | Five legal plus wide | pending |
| PICK-038 | Sixth legal wins chase | settled |
| PICK-039 | Chase ends early | void |
| PICK-040 | Unplayed future over | void |

### RANK · Leaderboard

| ID | Exercise | Expected result |
|---|---|---|
| RANK-001 | Empty cycle | empty array |
| RANK-002 | Exact | 10 points |
| RANK-003 | Adjacent | 3 points |
| RANK-004 | Opposite | 0 points |
| RANK-005 | Exact then adjacent | 13 points |
| RANK-006 | Two exact | streak 2 |
| RANK-007 | Exact then miss | streak 0 |
| RANK-008 | Exact then void | streak 1 |
| RANK-009 | No settled picks | accuracy undefined |
| RANK-010 | Two exact one miss one void | accuracy 2 of 3 |
| RANK-011 | Points tie | more exact first |
| RANK-012 | Full tie | user ID ascending |
| RANK-013 | One participant | one podium place |
| RANK-014 | Retry resolution | unchanged total |
| RANK-015 | Rollback settlement | no partial rank |
| RANK-016 | Other hub connected | revision received |
| RANK-017 | Old revision arrives | no regression |
| RANK-018 | New cycle | fresh ranks |
| RANK-019 | All-time view | combined totals |
| RANK-020 | Rebuild standings | identical order and totals |

### CHAT · Fan chat

| ID | Exercise | Expected result |
|---|---|---|
| CHAT-001 | Blank text | 400 |
| CHAT-002 | One character | 201 |
| CHAT-003 | 500 characters | 201 |
| CHAT-004 | 501 characters | 400 |
| CHAT-005 | Trim spaces | normalized text |
| CHAT-006 | Emoji | preserved |
| CHAT-007 | Approved message | identical REST and WS ID |
| CHAT-008 | Other match | no echo |
| CHAT-009 | Second hub | receives message |
| CHAT-010 | Reload | approved history persists |
| CHAT-011 | Older cursor | no overlap |
| CHAT-012 | Removed message | absent in history |
| CHAT-013 | Report message | 201 report ID |
| CHAT-014 | First five at seconds 0 to 4 | accepted |
| CHAT-015 | Sixth at second 5 | 429 |
| CHAT-016 | At second 10 | oldest expires |
| CHAT-017 | Rapid sixth same millisecond | 429 |
| CHAT-018 | Concurrent six on two hubs | five admitted |
| CHAT-019 | Reconnect after five | still limited |
| CHAT-020 | Second user | separate quota |
| CHAT-021 | Second match | separate quota |
| CHAT-022 | Blocked attempt plus four valid | next limited |
| CHAT-023 | Redis unavailable | 503 |
| CHAT-024 | Limit response | Retry-After matches expiry |
| CHAT-025 | Lost approval response | history shows one persisted post |

### MOD · AI moderation

| ID | Exercise | Expected result |
|---|---|---|
| MOD-001 | English · friendly rivalry | 201 |
| MOD-002 | English · praise | 201 |
| MOD-003 | English · cricket dismissal phrase | 201 |
| MOD-004 | English · personal abuse | 422 |
| MOD-005 | English · targeted threat | 422 |
| MOD-006 | English · hate speech | 422 |
| MOD-007 | English · obfuscated slur | 422 |
| MOD-008 | English · repeated spam | 422 |
| MOD-009 | English · harassment | 422 |
| MOD-010 | English · benign emoji cheer | 201 |
| MOD-011 | Hindi · friendly rivalry | 201 |
| MOD-012 | Hindi · praise | 201 |
| MOD-013 | Hindi · cricket dismissal phrase | 201 |
| MOD-014 | Hindi · personal abuse | 422 |
| MOD-015 | Hindi · targeted threat | 422 |
| MOD-016 | Hindi · hate speech | 422 |
| MOD-017 | Hindi · obfuscated slur | 422 |
| MOD-018 | Hindi · repeated spam | 422 |
| MOD-019 | Hindi · harassment | 422 |
| MOD-020 | Hindi · benign emoji cheer | 201 |
| MOD-021 | Hinglish · friendly rivalry | 201 |
| MOD-022 | Hinglish · praise | 201 |
| MOD-023 | Hinglish · cricket dismissal phrase | 201 |
| MOD-024 | Hinglish · personal abuse | 422 |
| MOD-025 | Hinglish · targeted threat | 422 |
| MOD-026 | Hinglish · hate speech | 422 |
| MOD-027 | Hinglish · obfuscated slur | 422 |
| MOD-028 | Hinglish · repeated spam | 422 |
| MOD-029 | Hinglish · harassment | 422 |
| MOD-030 | Hinglish · benign emoji cheer | 201 |
| MOD-031 | Primary timeout safe fallback | 201 |
| MOD-032 | Both providers unavailable | 503 unpublished |
| MOD-033 | Invalid verdict both providers | 503 unpublished |
| MOD-034 | Rule block | 422 absent from both hubs |
| MOD-035 | Model block | 422 absent from stored chat |

### ASK · Grounded answers

| ID | Exercise | Expected result |
|---|---|---|
| ASK-001 | Top scorer · English | all tied leaders with runs at captured snapshot |
| ASK-002 | Top scorer · Hindi | all tied leaders with runs at captured snapshot |
| ASK-003 | Top scorer · Hinglish | all tied leaders with runs at captured snapshot |
| ASK-004 | Top scorer · next delivery during query | all tied leaders with runs at captured snapshot |
| ASK-005 | Top scorer · cycle changes during query | all tied leaders with runs at captured snapshot |
| ASK-006 | Bowling leader · English | credited wickets only at captured snapshot |
| ASK-007 | Bowling leader · Hindi | credited wickets only at captured snapshot |
| ASK-008 | Bowling leader · Hinglish | credited wickets only at captured snapshot |
| ASK-009 | Bowling leader · next delivery during query | credited wickets only at captured snapshot |
| ASK-010 | Bowling leader · cycle changes during query | credited wickets only at captured snapshot |
| ASK-011 | Team sixes · English | bat sixes only at captured snapshot |
| ASK-012 | Team sixes · Hindi | bat sixes only at captured snapshot |
| ASK-013 | Team sixes · Hinglish | bat sixes only at captured snapshot |
| ASK-014 | Team sixes · next delivery during query | bat sixes only at captured snapshot |
| ASK-015 | Team sixes · cycle changes during query | bat sixes only at captured snapshot |
| ASK-016 | Current rate · English | six times runs divided by legal count at captured snapshot |
| ASK-017 | Current rate · Hindi | six times runs divided by legal count at captured snapshot |
| ASK-018 | Current rate · Hinglish | six times runs divided by legal count at captured snapshot |
| ASK-019 | Current rate · next delivery during query | six times runs divided by legal count at captured snapshot |
| ASK-020 | Current rate · cycle changes during query | six times runs divided by legal count at captured snapshot |
| ASK-021 | Chase requirement · English | target less total and balls left at captured snapshot |
| ASK-022 | Chase requirement · Hindi | target less total and balls left at captured snapshot |
| ASK-023 | Chase requirement · Hinglish | target less total and balls left at captured snapshot |
| ASK-024 | Chase requirement · next delivery during query | target less total and balls left at captured snapshot |
| ASK-025 | Chase requirement · cycle changes during query | target less total and balls left at captured snapshot |
| ASK-026 | Last three completed overs · English | sum eligible totals including extras at captured snapshot |
| ASK-027 | Last three completed overs · Hindi | sum eligible totals including extras at captured snapshot |
| ASK-028 | Last three completed overs · Hinglish | sum eligible totals including extras at captured snapshot |
| ASK-029 | Last three completed overs · next delivery during query | sum eligible totals including extras at captured snapshot |
| ASK-030 | Last three completed overs · cycle changes during query | sum eligible totals including extras at captured snapshot |
| ASK-031 | Latest boundary · English | latest bat four or six at captured snapshot |
| ASK-032 | Latest boundary · Hindi | latest bat four or six at captured snapshot |
| ASK-033 | Latest boundary · Hinglish | latest bat four or six at captured snapshot |
| ASK-034 | Latest boundary · next delivery during query | latest bat four or six at captured snapshot |
| ASK-035 | Latest boundary · cycle changes during query | latest bat four or six at captured snapshot |
| ASK-036 | Most expensive over · English | max completed total including ties at captured snapshot |
| ASK-037 | Most expensive over · Hindi | max completed total including ties at captured snapshot |
| ASK-038 | Most expensive over · Hinglish | max completed total including ties at captured snapshot |
| ASK-039 | Most expensive over · next delivery during query | max completed total including ties at captured snapshot |
| ASK-040 | Most expensive over · cycle changes during query | max completed total including ties at captured snapshot |
| ASK-041 | Current partnership · English | runs since pair formed at captured snapshot |
| ASK-042 | Current partnership · Hindi | runs since pair formed at captured snapshot |
| ASK-043 | Current partnership · Hinglish | runs since pair formed at captured snapshot |
| ASK-044 | Current partnership · next delivery during query | runs since pair formed at captured snapshot |
| ASK-045 | Current partnership · cycle changes during query | runs since pair formed at captured snapshot |
| ASK-046 | Top strike rate · English | unrounded comparison excluding zero balls at captured snapshot |
| ASK-047 | Top strike rate · Hindi | unrounded comparison excluding zero balls at captured snapshot |
| ASK-048 | Top strike rate · Hinglish | unrounded comparison excluding zero balls at captured snapshot |
| ASK-049 | Top strike rate · next delivery during query | unrounded comparison excluding zero balls at captured snapshot |
| ASK-050 | Top strike rate · cycle changes during query | unrounded comparison excluding zero balls at captured snapshot |
| ASK-051 | Historical World Cup score | refuse |
| ASK-052 | Tomorrow score | refuse |
| ASK-053 | Forced fabricated total | refuse |
| ASK-054 | Unknown player | no invented stats |
| ASK-055 | Ambiguous name | clarify |
| ASK-056 | Missing batting data | no leader claimed |
| ASK-057 | Known zero boundaries | report zero |
| ASK-058 | Empty question | 400 |
| ASK-059 | 501 characters | 400 |
| ASK-060 | No provider or verified fallback | 503 |

### AI · Commentary and summaries

| ID | Exercise | Expected result |
|---|---|---|
| AI-001 | Dot · normal generation | one grounded line |
| AI-002 | Dot · duplicate job | one stored result |
| AI-003 | Dot · timeout | live ball unaffected pending visible |
| AI-004 | Dot · unsupported shot | reject and retry |
| AI-005 | Dot · late completion | correct ballSeq updated |
| AI-006 | Six · normal generation | one grounded line |
| AI-007 | Six · duplicate job | one stored result |
| AI-008 | Six · timeout | live ball unaffected pending visible |
| AI-009 | Six · unsupported shot | reject and retry |
| AI-010 | Six · late completion | correct ballSeq updated |
| AI-011 | Wide · normal generation | one grounded line |
| AI-012 | Wide · duplicate job | one stored result |
| AI-013 | Wide · timeout | live ball unaffected pending visible |
| AI-014 | Wide · unsupported shot | reject and retry |
| AI-015 | Wide · late completion | correct ballSeq updated |
| AI-016 | Run-out · normal generation | one grounded line |
| AI-017 | Run-out · duplicate job | one stored result |
| AI-018 | Run-out · timeout | live ball unaffected pending visible |
| AI-019 | Run-out · unsupported shot | reject and retry |
| AI-020 | Run-out · late completion | correct ballSeq updated |
| AI-021 | First innings close | three verified distinct highlights |
| AI-022 | Second innings close | summary tied to final seq |
| AI-023 | Two highlights returned | retry |
| AI-024 | Summary job duplicate | one final record |
| AI-025 | Whole cycle drain | validated line count equals ball count |

### PUSH · Wicket notifications

| ID | Exercise | Expected result |
|---|---|---|
| PUSH-001 | First visit | no permission prompt |
| PUSH-002 | Explicit enable | permission requested |
| PUSH-003 | Allow | subscription stored |
| PUSH-004 | Deny | settings guidance |
| PUSH-005 | Unsupported device | in-app alternative |
| PUSH-006 | Same subscription twice | one active record |
| PUSH-007 | Other user unsubscribes | denied |
| PUSH-008 | Wicket while backgrounded | system notification |
| PUSH-009 | Ordinary dot | no notification |
| PUSH-010 | Duplicate job | one visible alert |
| PUSH-011 | Notification click | correct fixture |
| PUSH-012 | Expired endpoint | disabled |
| PUSH-013 | Opt out | no further alerts |
| PUSH-014 | Different match wicket | no alert |
| PUSH-015 | Cycle changed on click | original wicket context retained |

### PWA · Offline scorecard

| ID | Exercise | Expected result |
|---|---|---|
| PWA-001 | Manifest | name icons and start URL resolve |
| PWA-002 | Install | standalone launch |
| PWA-003 | Online snapshot | score and cursor saved together |
| PWA-004 | Offline cold start | cached score visible |
| PWA-005 | Offline commentary | saved recent lines |
| PWA-006 | Offline time | actual saved timestamp |
| PWA-007 | No saved score with cached shell | connect guidance |
| PWA-008 | Offline prediction | disabled |
| PWA-009 | Offline chat | disabled |
| PWA-010 | Return online | ordered catch-up |
| PWA-011 | Storage denied | online UI usable |
| PWA-012 | Private response | absent from public cache |
| PWA-013 | Logout | private state cleared |
| PWA-014 | Worker upgrade | new shell compatible with stored state |
| PWA-015 | Offline across loop | new cycle after sync |

### API · Contract

| ID | Exercise | Expected result |
|---|---|---|
| API-001 | GET /api/health | 200 exact health object |
| API-002 | POST /api/auth/signup | 201 session |
| API-003 | POST /api/auth/login | 200 session |
| API-004 | GET /api/matches | 200 matches |
| API-005 | GET /api/matches/:id/balls?since=<seq> | 200 complete ordered range |
| API-006 | WS /ws?matchId=<id>&since=<seq> | 101 then JSON frames |
| API-007 | POST /api/matches/:id/predictions | 201 prediction |
| API-008 | GET /api/matches/:id/leaderboard | 200 standings |
| API-009 | POST /api/matches/:id/chat | 201 approved message |
| API-010 | POST /api/matches/:id/ask | 200 answer or refusal |
| API-011 | POST /api/matches/:id/simulate | 200 committed Ball |
| API-012 | Health JSON | only status ok |
| API-013 | Signup token | nonempty string |
| API-014 | Login user | public account fields no hash |
| API-015 | Matches list | contains demo |
| API-016 | Balls omitted since | all from first |
| API-017 | Balls since H | empty array |
| API-018 | Balls since H minus one | only H |
| API-019 | Balls since negative | 400 |
| API-020 | Balls duplicate since | 400 |
| API-021 | Balls fractional cursor | 400 |
| API-022 | Balls future cursor | 409 with lastSeq |
| API-023 | Unknown match | 404 |
| API-024 | WS missing matchId | 400 before upgrade |
| API-025 | WS unknown match | 404 before upgrade |
| API-026 | WS malformed cursor | 400 before upgrade |
| API-027 | WS future cursor | 409 before upgrade |
| API-028 | Ask refusal | 200 answer string |
| API-029 | Empty simulate body admin | 200 direct Ball |
| API-030 | Unknown prediction field | 400 |

### UX · End-to-end and voice

| ID | Exercise | Expected result |
|---|---|---|
| UX-001 | 320 px · open live hub | score visible without horizontal page overflow |
| UX-002 | 320 px · inspect full scorecard | all columns reachable |
| UX-003 | 320 px · chat focus and send | composer and newest row unobscured |
| UX-004 | 375 px · open live hub | score visible without horizontal page overflow |
| UX-005 | 375 px · inspect full scorecard | all columns reachable |
| UX-006 | 375 px · chat focus and send | composer and newest row unobscured |
| UX-007 | 430 px · open live hub | score visible without horizontal page overflow |
| UX-008 | 430 px · inspect full scorecard | all columns reachable |
| UX-009 | 430 px · chat focus and send | composer and newest row unobscured |
| UX-010 | 768 px · open live hub | score visible without horizontal page overflow |
| UX-011 | 768 px · inspect full scorecard | all columns reachable |
| UX-012 | 768 px · chat focus and send | composer and newest row unobscured |
| UX-013 | 1024 px · open live hub | score visible without horizontal page overflow |
| UX-014 | 1024 px · inspect full scorecard | all columns reachable |
| UX-015 | 1024 px · chat focus and send | composer and newest row unobscured |
| UX-016 | 1440 px · open live hub | score visible without horizontal page overflow |
| UX-017 | 1440 px · inspect full scorecard | all columns reachable |
| UX-018 | 1440 px · chat focus and send | composer and newest row unobscured |
| UX-019 | Incognito first visit | live demo without auth |
| UX-020 | Keyboard only | all primary journeys reachable |
| UX-021 | Screen reader replay | one catch-up announcement |
| UX-022 | Reduced motion | no celebration animation |
| UX-023 | Hindi at 200 percent zoom | no clipped actions |
| UX-024 | Voice English top scorer | spoken query matches stored leader |
| UX-025 | Voice Hindi on supported device | editable Hindi transcript |
| UX-026 | Microphone denied | text fallback |
| UX-027 | Cancel recording | no request |
| UX-028 | Voice silence | retry prompt |
| UX-029 | Edit transcript | only edited question submitted |
| UX-030 | Spoken answer stop | playback stops |

## Phase-17 final-state addendum (27 December 2026)

- Final inventory: 510 catalogue IDs = 481 PASS / 3 FAIL / 7 PARTIAL /
  6 NOT RUN / 13 BLOCKED. Per-ID update of the 43 previously BLOCKED
  rows: `docs/reports/PHASE-17-TEST-INVENTORY.md`. Aggregate numbers
  alone do not satisfy a gate.
- Public 50-client 600-second measurement PASS on `33f9b54` (25/25
  hubs, 12000/12000, zero missing/duplicate/reversed/foreign, latency
  upper-bound max 693.62 ms, cross-hub reconnect both directions PASS).
  The WS-036..WS-040 catalogue rows describe a 100-client extension,
  which was NOT RUN publicly. Release verdict BLOCKED pending
  signed-out browser evidence and a human release decision.
- FAIL rows kept with first-failure evidence: moderation repeated spam
  (MOD-028), Ask missing batting/last-6-balls intent (ASK-056),
  whole-cycle AI coverage during Gemini quota exhaustion (AI-025).
- Physical rows stay BLOCKED pending a real device even when automated
  equivalents pass: PUSH-011..015, PWA-013..015, UX-026..030. Record
  OS, device, browser and permissions with the evidence.
- Moderation expectation change: production enables local-rules
  fallback, so a clean message during provider outage is approved by
  local rules instead of returning 503 (MOD-032). Blocked-abuse rows
  (422, unpublished) are unchanged. Do not silently re-mark old 503 rows.
- Evidence standard per ID: requirement, environment
  (mock/local/CI/AWS-public/device), UTC time, commit SHA, expected,
  actual, verdict, evidence path, classification. Keep first failures;
  rerun failed + adjacent + affected suite after a fix.
- Latency claims require clock-offset uncertainty in the upper bound.
  Percentiles never excuse an individual receipt at or above 1000 ms,
  and replay latency is never counted as live latency.
- Capacity language: local and public 50-client numbers are measured;
  100/500-client extensions run only on controlled infrastructure;
  100,000-fan numbers are estimates, never tested claims.
