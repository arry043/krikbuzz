# Krikbuzz Live — API contract

**v1.0 · 23 December 2026 · Implementation specification**

Companions: [Product requirements](./PRD.md) · [Architecture](./ARCHITECTURE.md) · [Database schema](./DATABASE_SCHEMA.md)

The evaluator’s 11 interfaces are fixed. Additional fields, response wrappers where unspecified, status choices and supporting routes below are product decisions. Proposed HTTPS host is `krikbuzz.arrry.in`. No live deployment is implied. Keep REST and native WebSocket on the same origin with no version prefix, redirects or hosting challenge.

## 1. Compatibility checklist

| Method | Exact endpoint | Access | Success |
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

**Conventions**

- Replace :id with the match string, normally `demo`. Send UTF-8 JSON with Content-Type application/json on body requests. Bare JSON responses have no global data envelope. Unknown body fields fail validation. Clients tolerate additive response fields and ignore unfamiliar event types.
- Bearer means `Authorization: Bearer <token>`. An admin inherits fan permissions. Browser cookies alone cannot authorize protected writes. Missing or invalid token yields 401. Enforce role before validating admin options.
- UTC timestamps use ISO 8601. IDs for users, messages, subscriptions and predictions are UUID strings. Wire cycleId is the positive cycle number scoped by matchId. Internal cycle UUIDs remain private. Integers are JSON numbers within the safe range. A nullable field uses null when known to be absent.
- Use Cache-Control: no-store for private responses and live snapshots. Persist only explicitly selected public data offline. Return X-Request-Id for correlation. Never place a token in a URL.
- The supplied brief gives no separate AI function-name list. Preserve any names supplied by the evaluator exactly. Internal provider operations are private.

## 2. Health and identity

GET health returns exactly the following body even when additional diagnostics are available separately.

```json
{"status":"ok"}
```

Signup and login bodies, respectively, use the following shape. Values are fictional fixtures.

```json
{"email":"fan@example.invalid","password":"example-only-42","name":"Arif"}
```

```json
{"email":"fan@example.invalid","password":"example-only-42"}
```

Both return the same session shape and set a rotating HttpOnly, Secure, SameSite=Lax refresh cookie scoped to /api/auth.

```json
{"token":"<access-token>","user":{"id":"00000000-0000-4000-8000-000000000001","email":"fan@example.invalid","name":"Arif","role":"fan","avatar":null}}
```

Normalize email by trimming and lowercasing. Require valid email, trimmed name of 1–50 characters and untrimmed password of 8–128 characters on signup. Reject role injection with 400. Duplicate email returns 409 EMAIL_TAKEN. Login failure returns generic 401 INVALID_CREDENTIALS. Never expose hashes, refresh values or emails in public fan data. Public Fan contains id, name and nullable avatar.

## 3. Match snapshot and delivery history

GET matches includes the continuous demo even with zero viewers. GET /api/matches/:id returns the same Match object directly. Read all snapshot fields at one committed sequence.

```json
{"matches":[{"id":"demo","title":"India vs Australia","format":"T20","simulated":true,"status":"live","cycleId":12,"lastSeq":3121,"innings":1,"over":15,"battingTeam":"India","bowlingTeam":"Australia","striker":"Virat Kohli","nonStriker":"Rohit Sharma","bowler":"Mitchell Starc","target":null,"requiredRunRate":null,"score":{"runs":142,"wickets":3,"legalBalls":88,"overs":"14.4","runRate":9.68},"predictionWindow":{"cycleId":12,"innings":1,"over":16,"status":"open"},"updatedAt":"2026-12-23T10:30:00.000Z"}]}
```

PredictionWindow is null if no upcoming over is eligible. Target and requiredRunRate are null outside a live chase. Rates are rounded to two decimals, null if undefined. Overs is a string. The snapshot changes after each ball. Use lastSeq to open the live socket without replaying the full history.

GET /api/matches/demo/balls?since=3120 returns the following when the committed watermark is 3121. Each array element is also the exact WebSocket Ball shape and simulation response.

```json
{"balls":[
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
]}
```

- Omitted since defaults to 0. Accept one nonnegative decimal safe integer. Reject empty, negative, fractional, duplicate and malformed values with 400 INVALID_CURSOR. A future cursor returns 409 CURSOR_AHEAD with details.lastSeq. Fetch a fresh snapshot.
- Pin H at request start. Return every committed ball with since < seq ≤ H ascending across cycle boundaries. No pagination or implicit cap. At H return `{"balls":[]}`. Commitments after H arrive on the next request or socket.
- seq starts at 1 and increases by one per attempt forever within the match. Innings is 1 or 2. Over is 1–20. Ball is the legal count within this over after the attempt, 0–6. DeliveryInOver starts at 1 and includes illegal deliveries. A sixth legal ball ends over 15 at score.overs "15.0".
- runs = batRuns + extras. extraType is null, wide, no_ball, bye or leg_bye. A wide or no-ball has isLegal false. Dismissal is null or an object with kind, batter, nullable creditedBowler and fielders array. Optional shot data may appear when recorded. Timestamp is recorded before commit. Score reflects this ball, even when the next cycle starts immediately.

## 4. Predictions and leaderboard

POST predictions only for the window returned by the latest Match. All three fields are required. Optional cycleId guards against stale forms.

```json
{"innings":1,"over":16,"bucket":"6-10"}
```

```json
{"id":"00000000-0000-4000-8000-000000000002","matchId":"demo","cycleId":12,"innings":1,"over":16,"bucket":"6-10","status":"pending","points":null,"resolvedSeq":null}
```

Require integer innings and over, and exactly one of `0-5`, `6-10`, `11+`. Invalid types or buckets return 400. Return 409 STALE_CYCLE, PREDICTION_CLOSED or DUPLICATE_PREDICTION for state conflicts. The server locks on the first attempt including wides. Concurrent submissions share one unique key per fan, cycle, innings and over. If the response is lost, query /predictions/me before retrying.

After six legal balls, sum team runs including extras. Exact earns 10, adjacent 3, opposite 0. Settled receipts carry status settled, numeric points and resolvedSeq. Incomplete or unplayed overs become void with null points and the ending sequence. Retry must never award twice.

GET leaderboard defaults to current cycle. Optional scope=all aggregates across cycles. Rank from 1 by points descending, exact descending and userId ascending. Empty leaderboard is an empty array. A later example after over 16 follows.

```json
{"matchId":"demo","cycleId":12,"revision":3130,"leaderboard":[{"rank":1,"userId":"00000000-0000-4000-8000-000000000001","name":"Arif","avatar":null,"points":10,"exact":1,"close":0,"misses":0,"streak":1}]}
```

Revision is the latest included resolution seq, initially 0. For scope=all, cycleId is null and streak refers to the current cycle.

## 5. Fan chat, Ask and simulation

POST chat accepts trimmed plain text of 1–500 characters.

```json
{"text":"What a finish to the over!"}
```

```json
{"id":"00000000-0000-4000-8000-000000000003","matchId":"demo","author":{"id":"00000000-0000-4000-8000-000000000001","name":"Arif","avatar":null},"text":"What a finish to the over!","createdAt":"2026-12-23T10:30:05.000Z"}
```

Count valid attempts across instances per user and match over (now − 10 seconds, now]. Five permitted. The sixth returns 429 with Retry-After in seconds. A moderation block consumes an attempt, returns 422 MESSAGE_BLOCKED and never enters history or broadcast. If neither provider verifies safety return 503 MODERATION_UNAVAILABLE. Merge approved HTTP and socket messages by ID regardless of arrival order.

POST ask accepts a trimmed question of 1–500 characters. Typed and voice transcripts share the route.

```json
{"question":"What is the current run rate?"}
```

```json
{"answer":"India’s current run rate is 9.68 runs per over."}
```

Compute against one stored snapshot. Optional response headers X-Match-Seq and X-Match-Cycle identify evidence without altering the body. Unsupported questions, unknown statistics or instructions to fabricate facts receive 200 with a refusal. A provider outage without a verified fallback returns 503 ASK_UNAVAILABLE.

```json
{"answer":"I can only verify facts from this simulated match."}
```

POST simulate accepts an empty request or {}. Verify admin, commit one attempt via the ordinary writer and return the Ball directly. The identical seq appears on the stream. An illegal attempt is valid. Never retry blindly after a timeout because each successful call advances play.

## 6. Native WebSocket protocol

Connect to `wss://krikbuzz.arrry.in/ws?matchId=demo&since=3121`. Public, receive-only JSON text frames. No subscription frame, subprotocol or Socket.IO handshake. Require matchId and use REST cursor rules. Before upgrade return HTTP 400 for malformed input, 404 for an unknown match and 409 for a future cursor. Browser clients unable to inspect upgrade errors should fetch the REST snapshot.

1. Subscribe and buffer before reading H. Queue all stored balls through H in order. Merge buffered deliveries above H, reconcile gaps from storage and discard duplicate seq values.
2. Send sync_complete with the last contiguous queued seq, then continue live. If the fan requests since 120, H is 125 and 126 arrives during replay, expected ball order is 121 through 126. No live delivery overtakes older replay.
3. Persist score and last applied seq atomically. Ignore older duplicates. On a gap, hold later deliveries and recover from the last contiguous seq. After disconnect reconnect with jittered backoff from that cursor. Refresh other panels separately.
4. Only ball advances the cursor. Other frames carry type and matchId plus the fields below. Scope cycle-specific events by cycleId. EventId, when present, is an opaque deduplication key. Older asynchronous results must stay attached to their source cycle.

| type | Additional fields | Client action |
|---|---|---|
| ball | Full Ball from section 3 | Update immediately without waiting for AI |
| sync_complete | lastSeq | Mark caught up once applied locally |
| heartbeat | lastSeq, timestamp | Detect stalls, never skip ahead |
| commentary | cycleId, ballSeq, line, status | Replace pending text by ballSeq |
| prediction_locked | cycleId, innings, over, firstSeq | Disable that window |
| over_complete | cycleId, innings, over, runs, bucket, finalSeq | Show result and refresh picks |
| leaderboard | cycleId, revision | Refetch if newer |
| chat | message matching section 5 | Append approved message once |
| chat_removed | messageId | Remove from visible history |
| innings_complete | cycleId, innings, finalSeq, score | Freeze innings panel |
| innings_summary | cycleId, innings, paragraph, highlights | Render exactly three evidence-linked highlights |
| match_complete | cycleId, finalSeq, result | Preserve previous outcome |
| match_started | cycleId, startSeq | Refresh snapshot and reset cycle panels |

Example independent frames are shown as an array for documentation only. Transmit one object per frame.

```json
[
  {"type":"sync_complete","matchId":"demo","lastSeq":3121},
  {"type":"commentary","matchId":"demo","cycleId":12,"ballSeq":3121,"line":"Four runs for Kohli off Starc.","status":"ready"},
  {"type":"leaderboard","matchId":"demo","cycleId":12,"revision":3130}
]
```

Use protocol ping/pong for connection health. Close normally with 1000, on restart with 1012 and on backpressure with 1013. Recover unexpected closure from the saved cursor. Chat and prediction writes use REST exclusively.

## 7. Supporting HTTP interfaces

These are implementation extensions. For list histories, accept optional opaque cursor and limit 1–100, default 30. Return newest first with nullable nextCursor. Reject invalid or cross-match cursors. Do not apply this pagination to the required balls endpoint.

| Route | Access and behavior |
|---|---|
| POST /api/auth/refresh | Valid refresh cookie and trusted origin. Rotate and return session, 200. Reused or expired cookie returns 401. |
| POST /api/auth/logout | Trusted origin, revoke current refresh family, clear cookie, 204. |
| GET /api/auth/me | Bearer, 200 {user} |
| PATCH /api/auth/profile | Bearer, partial {name,avatar,preferences}, 200 {user,preferences}. Reject role changes. |
| GET /api/health/ready | 200 {status:"ready"} or 503 when required dependencies or writer are unhealthy |
| GET /api/docs | Public Swagger UI with sanitized fixtures |
| POST /api/notifications/subscribe | Bearer, {matchId,subscription:{endpoint,keys:{p256dh,auth}}}, upsert caller’s device and return 200 {subscriptionId,enabled:true} |
| DELETE /api/notifications/unsubscribe | Bearer, {subscriptionId}, disable own subscription, idempotent 204 |

All following paths use the prefix `/api/matches/:id`. Reads return 200. Optional cycleId and innings filters select historical data where applicable. The shapes below use descriptive field notation, not literal JSON.

| Method and suffix | Access | Shape |
|---|---|---|
| GET /scorecard | Public | {cycleId,lastSeq,innings:[{innings,team,score,batting,bowling,extras,fallOfWickets,yetToBat}]} |
| GET /commentary | Public | {items:[{ballSeq,line,status}],nextCursor} |
| GET /chat | Public | {messages:[Message],nextCursor}, approved and visible only |
| GET /predictions/me | Bearer | {predictions:[Prediction],nextCursor} |
| GET /predictions/distribution | Bearer | {innings,over,total,counts}, counts keyed by bucket, visible after own vote or lock |
| GET /statistics | Public | {cycleId,lastSeq,overs,scoringDistribution,shots,momentum} |
| GET /summary | Public | {cycleId,innings,status,paragraph,highlights}, pending has null paragraph and empty highlights |
| GET /highlights | Public | {cycleId,innings,highlights:[{text,ballSeqs}]} |
| GET /partnerships | Public | {cycleId,innings,partnerships:[{batters,runs,balls,startSeq,endSeq}]} |
| POST /chat/:messageId/report | Bearer | {reason} → 201 {reportId} |
| DELETE /chat/:messageId | Admin | {reason} → 204, audit removal and emit chat_removed |

## 8. Error contract

```json
{"statusCode":422,"code":"MESSAGE_BLOCKED","message":"Please keep the conversation respectful.","requestId":"req-demo-01"}
```

Use a stable machine code, safe display message and request ID. Optional details may contain field errors, lastSeq or retryAfterSeconds. Do not echo passwords, abusive content, model prompts or stack traces.

| HTTP | Codes | Client handling |
|---|---|---|
| 400 | INVALID_BODY, INVALID_CURSOR, INVALID_BUCKET | Correct request |
| 401 | AUTH_REQUIRED, INVALID_TOKEN, INVALID_CREDENTIALS | Refresh once when applicable, otherwise sign in |
| 403 | ADMIN_REQUIRED, CHAT_RESTRICTED, FORBIDDEN | Explain unavailable action |
| 404 | MATCH_NOT_FOUND, RESOURCE_NOT_FOUND | Refresh selection |
| 409 | EMAIL_TAKEN, CURSOR_AHEAD, STALE_CYCLE, DUPLICATE_PREDICTION, PREDICTION_CLOSED | Reconcile authoritative state |
| 422 | MESSAGE_BLOCKED | Edit message before resubmission |
| 429 | RATE_LIMITED | Respect Retry-After |
| 500 | INTERNAL_ERROR | Show request ID and recover reads safely |
| 503 | MODERATION_UNAVAILABLE, ASK_UNAVAILABLE, SERVICE_UNAVAILABLE | Preserve draft, retry safely |

## 9. Contract acceptance tests

- [ ] From incognito verify exact health body, demo discovery, native upgrade and fresh deliveries at least every three seconds through a cycle change.
- [ ] Sign up, log in, deny role injection, reject missing credentials, deny fan simulation and verify a single admin-generated delivery in HTTP and WS.
- [ ] Compare REST and WS for the same range, including zero, equal and invalid cursors. Disconnect for 30 seconds and reconnect through the other hub during a delivery.
- [ ] Connect 50 clients for 10 minutes. Compare each received sequence against durable history. Require zero missed, repeated or reversed balls and every live receipt under 1,000 ms using synchronized clocks.
- [ ] Race two picks against the first wide. Test 5/6 and 10/11 boundaries, all nine scoring outcomes, repeated settlement and a void over.
- [ ] Across two hubs verify five accepted safe attempts, sixth 429, recovery after expiry and an independent abusive request returning 422 without broadcast.
- [ ] Verify a factual answer, a refusal and provider timeout. Confirm one validated commentary line per delivery and three highlights per completed innings.
- [ ] Verify push subscribe and removal, offline cold start and ordered catch-up, voice transcript and text fallback. Record actual browser, commit and evidence.

These are release gates. Run them against the implementation before reporting compliance.

## 10. PHASE-12 to PHASE-14 Extensions (Non-breaking)

- `GET /api/notifications/public-key` (Public): `{ configured: boolean, publicKey: string | null }`
- `GET /api/notifications/status` (Bearer): `{ configured, publicKey, subscriptions: [{ subscriptionId, matchId, enabled, endpointHost, createdAt }] }`
- `DELETE /api/notifications/subscriptions/:id` (Bearer): idempotent `204`
- `GET /api/matches/:id/history` (Public, `?cycleId=&innings=&limit=`): `{ matchId, cycleId, attempts }`
- `GET /api/matches/:id/snapshot` (Public, `?cycleId=&seq=`): sequence-bounded `HistoricalSnapshotResult`
- `GET /api/matches/:id/insights` (Public, `?cycleId=&innings=&seq=`): `{ matchId, cycleId, innings, lastSeq, target, analytics, partnerships, fallOfWickets }`
- `GET /api/admin/reports`, `PATCH /api/admin/reports/:id` (Admin Bearer)
- `GET /api/admin/users`, `POST /api/admin/users/:id/restriction` (Admin Bearer)
- `GET /api/admin/matches/:id`, `POST /api/admin/simulator/step`, `GET /api/admin/audit-logs`, `GET /api/admin/system` (Admin Bearer)
