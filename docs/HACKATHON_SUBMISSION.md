# Krikbuzz Live - Hackathon Submission Package (20 items)

AccioJob portal deadline: 27 Dec 2026, 23:59 IST. Live link must stay up until 31 Jan 2027.
No external submission has been made. Only a real submission receipt
establishes submission. Final evidence: docs/reports/FINAL_ACCEPTANCE_REPORT_2026-12-27.md

## Actual hackathon requirements found in repo/report

From PRD.md / AGENTS.md / IMPLEMENTATION.md and the 27 Dec work report:

- Scoring target 130/130: M1 Auth 10, M2 Feed/scoring 12, M3 Realtime 20,
  M4 Predictions 15, M5 Chat 10, M6 AI 18, M7 Product/engineering 15
  (100 core), G1 two hubs + G2 exactly-three-highlights (points unspecified),
  B1 push + B2 offline PWA + B3 voice (+30 combined ceiling, no per-bonus
  split supplied). Extras X1-X11 in scope, defer first if time tightens.
- Exact public contract: 11 method/path pairs (health, signup, login,
  matches, balls?since, WS /ws?matchId&since, predictions, leaderboard,
  chat, ask, simulate admin-only). No prefix, no Socket.IO, health exactly
  `{"status":"ok"}`.
- Realtime gate: 50 independent public clients, 10 minutes, both hubs,
  every ball under 1 second, zero missing/duplicate/reversed, ordered
  replay (121-126 example), clock-uncertainty in latency bound.
- Submission checklist S: public repo with PRD/README/ARCHITECTURE/
  .env.example/lockfile/migrations/seed/tests/CI, meaningful commits on
  each of 23-27 Dec, no secrets in history, README with setup/logins/
  feature status/limitations/AI usage log, architecture diagrams and
  100k-fan discussion, supporting evidence (API docs, load/reconnect
  report, accessibility, device proof per bonus, deployment/rollback,
  walkthrough recording), incognito live link with no platform auth.
- Phase-17 exit: final release traceable to tested build; submit on the AccioJob portal by 23:59 IST on 27 Dec 2026 and retain
  the receipt.

## AccioJob portal fields (confirmed) - exact values to enter

- Deadline: 27 Dec 2026, 23:59 IST. Do not submit from this package alone;
  retain the portal receipt - only a real receipt establishes submission.
- GitHub public repo (created 23 Dec 2026, after 21 Dec):
  https://github.com/arry043/krikbuzz
- Live link (opens signed out / incognito, no platform login):
  https://krikbuzz.arrry.in - keep it live until 31 Jan 2027 (AWS below).
- What did you build? (3 lines, max 600 characters - the text below is
  exactly 3 lines and 578 characters including the two line breaks):

```text
Krikbuzz Live is a real-time simulated T20 match centre: a ball every 2.5s over two WebSocket hubs with ordered replay, scorecard, next-over predictions, leaderboard and moderated fan chat.
AI commentary, 3-highlight innings summaries and Ask the Match are grounded in the PostgreSQL delivery ledger (Gemini/Groq with deterministic fallback), plus wicket push, offline PWA and voice Ask.
Built as a TypeScript monorepo (Next.js, NestJS, Prisma/PostgreSQL, Redis, Docker) on AWS EC2; public 50-client/600s test: 12,000/12,000 balls, max latency 693.62ms, zero loss or duplicates.
```

- Checkbox: README and ARCHITECTURE read and every line understood -
  tick only after Arif has read both files in full.

## AWS hosting until 31 Jan 2027 (no Paid upgrade)

- AWS Free Plan account with USD 100 credits (verified at signup); the
  Free Plan runs 183 days / until credits run out. Never upgrade to Paid.
- Instance m7i-flex.large (ap-south-1) at USD 0.10075/hour = USD 2.42/day.
  27 Dec to 31 Jan is about 35 days: instance about USD 84.63, plus public
  IPv4 (about USD 4.20 at USD 0.005/hour), 80 GiB gp3 EBS, data transfer
  and snapshots. Total is estimated within the USD 100 credits, but the
  margin is thin - read the actual balance in Billing/Cost Explorer,
  keep billing/credit alerts on, and do not add paid services. If credits
  run low before 31 Jan, shrink/stop non-essential resources rather than
  upgrading to Paid, and tell Arif first.

---

## 1. Title

Krikbuzz Live - Every Ball. Every Moment. Live.

## 2. Short description (about 50 words)

Krikbuzz Live is a real-time simulated cricket match centre: a ball every
2.5 seconds, ordered WebSocket replay across two hubs, next-over predictions
with live rankings, moderated fan chat in English/Hindi/Hinglish, grounded
AI commentary and Ask the Match, plus wicket push, offline PWA, and voice.

## 3. Long description

Open the link on a phone and the score is already moving. Krikbuzz Live
runs a continuous simulated India vs Australia T20 match, labelled as
simulated, with full scorecard, commentary, insights, and historical
replay. Fans predict the next over, climb a live leaderboard, chat with
AI moderation, and ask questions that are answered only from the saved
delivery ledger - with refusals for anything unsupported. If the network
drops, the same screen catches up in exact sequence order from the other
hub. The system is built like production: PostgreSQL ledger, transactional
outbox, Redis fan-out, two API/WebSocket hubs, background AI workers, and
truthful test evidence including what is still blocked.

## 4. Problem

Live sports products fail fans in three ways: scores arrive late or out of
order after a reconnect, engagement features (predictions, chat, rankings)
disagree with the score, and AI text invents facts. Small teams also cannot
afford always-on infrastructure and per-ball AI without careful design.

## 5. Solution

One authoritative delivery ledger in PostgreSQL. A single simulator writer
commits each ball, score, prediction settlement, and outbox events
atomically with a monotonic sequence. Redis distributes committed events to
two WebSocket hubs; reconnecting clients buffer, replay from the ledger,
and drain in order - exactly once, no gaps. AI never gates scoring and
never invents numbers: commentary is validated against stored ball facts,
Ask renders answers from verified queries, moderation falls back to local
rules so clean chat survives provider outages.

## 6. Features

- Live match centre: score, batters/bowler, rates, target, scorecard,
  commentary with filters, insights/charts, replay slider, share snapshot.
- Predictions: next-over buckets 0-5 / 6-10 / 11+, lock on first attempt
  (including wide/no-ball), 10/3/0 scoring, crowd distribution, personal
  analytics, cycle + all-time leaderboards.
- Fan chat: moderated English/Hindi/Hinglish, 5 attempts per 10 seconds
  across both hubs, report/admin removal, emoji, unread controls.
- AI: per-ball commentary, innings summaries with exactly three
  evidence-linked highlights, Ask the Match with refusal paths.
- Bonuses: wicket Web Push (B1), offline installable PWA (B2), voice Ask
  with editable transcript (B3) - implemented, device proof BLOCKED pending physical device (see limitations).
- Product: English/Hindi UI, shortcuts, data saver, diagnostics, admin
  console, accessibility work (keyboard, reduced motion, zoom, semantics).

## 7. Architecture

Next.js web + two NestJS API/WebSocket hubs behind Nginx/Caddy on one AWS
EC2 host (Mumbai); PostgreSQL (Prisma) authoritative ledger; Redis Pub/Sub

- BullMQ; simulator single writer; relay + worker processes; shared
  TypeScript contracts/engine/AI packages in a pnpm/Turborepo monorepo.
  Diagrams, replay protocol, locking, and trade-offs: ARCHITECTURE.md.
  Deployment: docs/AWS_DEPLOYMENT.md.

## 8. AI usage

Runtime: Gemini `gemini-3.5-flash-lite` primary (commentary proven in
production; free-tier quota returned 429 RESOURCE_EXHAUSTED on 27 Dec,
so later cycles were fallback-heavy - do not claim AI on every ball),
Groq `openai/gpt-oss-20b` fallback (direct generation proven;
structured commentary reasoning-budget fix in final code),
deterministic local rules for moderation fallback and factual pending
text. Summaries 26/26 ready with exactly three highlights, attribution
partial. Ask: model classifies intent into allowlisted operations;
backend queries and deterministic rendering supply every name and number.
Development AI usage is logged in README with date, tool, task, review,
and verification.

## 9. Realtime design

Native WebSocket, no Socket.IO. Subscribe-and-buffer before reading the
committed high watermark H, replay `(since, H]` from PostgreSQL in bounded
batches, drain buffered live events in order, fill gaps from storage,
deduplicate by sequence, heartbeat + bounded backpressure with resumable
disconnect, IndexedDB checkpoint of applied cursor + scorecard. Only ball
events advance the delivery cursor.

## 10. Scalability

Measured: local dual-hub 50-client baselines (500/500 receipts) and
public AWS 50-client 600-second run PASS on 33f9b54 (25/25 hubs,
12000/12000 receipts, zero missing/duplicate/reversed/foreign, latency
upper-bound max 693.62 ms, cross-hub reconnect both directions PASS;
release verdict BLOCKED pending signed-out browser evidence and human
release decision). Theoretical 100,000 fans:
about 100 MB burst / 40 MB/s average ball egress at 1 KB per ball, >100
MB/s effective to land inside 1 second, chat amplification on top.
100,000 fans is an estimate with a scale path (gateway hosts/regions,
serialize once per hub, partition, cache snapshots, shard chat), NOT a
tested claim.

## 11. Testing

510 planned cases, 16 suites (AUTH, ROLE, ENG, SIM, WS, REC, PICK, RANK,
CHAT, MOD, ASK, AI, PUSH, PWA, API, UX). Final inventory: 481 PASS /
3 FAIL / 7 PARTIAL / 6 NOT RUN / 13 BLOCKED; see
PHASE-17-TEST-INVENTORY.md and the final acceptance report. Vitest, Supertest, Playwright, axe-core, raw
WebSocket harness, fault injection, CI. Unexecuted checks are never
marked PASS; mocked, local, public, and device evidence are labelled
separately.

## 12. Challenges

- Exactly-once ordered delivery across two hubs during replay overlap.
- Prediction locking racing the first illegal delivery; settlement once.
- AI grounding: validating generated text against ball facts, refusing
  invented statistics, keeping scoring independent of provider latency.
- Provider reality: default Gemini/Groq model IDs returned 404 for new
  accounts; moderation fail-closed blocked clean chat until local-rules
  fallback. Both found live, fixed, and documented.
- Hosting: Oracle capacity-blocked and Google billing-blocked before AWS
  Free Plan deployment on deadline day, without a Paid upgrade.
- Truthful evidence under time pressure: blocked device/public checks are
  reported as blocked, not staged.

## 13. URLs

- Live: https://krikbuzz.arrry.in
- Repo: https://github.com/arry043/krikbuzz
- API: https://krikbuzz.arrry.in/api/health
- WebSocket: wss://krikbuzz.arrry.in/ws?matchId=demo&since=0
- Demo video: recorded in independent QA (`~/Desktop/ARRRY/Krikbuzz-QA/demo/Demo-Recording.mp4`, 1920x1080, 67s); Arif to host/upload if the portal asks
- Screenshots: 32 captured in independent QA (16 desktop + 16 mobile, `~/Desktop/ARRRY/Krikbuzz-QA/screenshots/`)

## 14. Installation / run locally

Node >= 22, pnpm, Docker Compose. `pnpm install --frozen-lockfile`, setup
env from `.env.example` (placeholders only), start the Docker stack,
open http://localhost:8080, verify `/api/health`. Full steps, production
run, test commands, and admin provisioning: README. Script names verified against the final README.

## 15. Demo accounts

Fresh signup on the live site is the evaluator path. Do not publish dev
seed credentials as production logins. Admin access: private procedure
only, never a published password. Final decision: Arif.

## 16. Demo script

See the demo script appendix below: phone-first score, two
consecutive balls, prediction + lock, leaderboard, chat send + blocked
abuse, Ask answer + refusal, disconnect/reconnect catch-up, scorecard/
insights, summary highlights, push/PWA/voice if device-proven, admin
denial for fan, performance evidence, scale trade-offs. Keep under the
portal time limit once known; default cut about 3 minutes + optional
60-second short cut.

## 17. Screenshots plan

Live hub mobile + desktop, scorecard, commentary, predictions/
leaderboard, chat, Ask answer + refusal, insights, offline PWA, push
notification, admin diagnostics. No secrets, tokens, emails, or
personal data in frame; simulated label visible. Full shot list in the
appendix.

## 18. Recording plan

Single-take screen recording with narration script, fallback takes per
segment, device segment for bonuses, export settings; upload/hosting
per portal rules (Arif to confirm). Appendix below.

## 19. Known limitations

Simulated data only; Ask direct current-batter/bowler questions and
last-6-balls still fail (QA-DEF-01/02) and a future final-score
question is not refused (QA-DEF-03); moderation spam/link
and repeat messages not blocked; Gemini quota exhaustion made
commentary fallback-heavy; push/PWA/voice device proof BLOCKED pending
Arif; signed-out browser evidence and human release decision pending;
two hubs share one host; 100k-fan figures are estimates; Free Plan
hosting kept live until 31 Jan 2027 within credits (see AWS note above). Full list:
docs/KNOWN_LIMITATIONS.md.

## 20. Future work

Cross-host hubs with managed PostgreSQL/Redis, 100/500-client controlled
load validation, chat room sharding, more Ask intents (last-6-balls
first), real-match data provider integration behind the same ledger,
richer personalization, native apps reusing the same contracts, and
cost-optimized AI batching with quota dashboards.

---

# Appendix: Demo Script, Screenshots, and Recording Plan

Status: recorded in independent QA (67s, 1080p) with 32 screenshots; Arif to host/upload if the portal asks. Portal
video/screenshot rules are unknown; confirm length, hosting, count and
format first. Default: one about-3-minute main recording, one
60-second cut, 8-10 screenshots. No external upload has been made. Do
not fake assets.

## Before recording

- Use a disposable fan account, clean browser profile, no personal tabs,
  notifications, emails, tokens, or env files visible. Simulated-live
  label must be visible in the opening shot.
- Pre-open tabs in order; wait for a fresh over boundary if showing
  prediction lock. Record at 1080p, browser zoom 100%, test audio first.
- Acceptance numbers: public 50-client 600 s measurement PASS on
  33f9b54 (12000/12000, max latency upper bound 693.62 ms); release
  sign-off, device bonuses and browser walkthrough still pending -
  narrate exactly that, never unrun results.

## Main script (about 3 minutes)

| Time | Show                                                             | Say (adapt, keep truthful)                                                                                                                  |
| ---- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00 | Live hub, phone width, score moving                              | "Krikbuzz Live. A simulated T20 ball every 2.5 seconds - watch two land without a refresh."                                                 |
| 0:20 | Scorecard + commentary                                           | "Every statistic traces to a saved delivery in PostgreSQL. Commentary is AI-generated per ball and validated against the stored facts."     |
| 0:45 | Prediction card, pick next over                                  | "Fans predict next-over runs. The first attempt - even a wide - locks the over, in the same transaction as scoring."                        |
| 1:05 | Leaderboard                                                      | "Settlement is once-only, ranks update live on a second client."                                                                            |
| 1:20 | Chat send, then a blocked abuse attempt (pre-approved test text) | "Chat is moderated in English, Hindi, and Hinglish, five attempts per ten seconds across both hubs. Abuse is rejected and never broadcast." |
| 1:45 | Ask: top scorer, then an invented-stat question                  | "Ask answers only from the ledger, with its as-of sequence - and refuses what it cannot verify."                                            |
| 2:10 | Disconnect network 30 s, reconnect                               | "Drop the network, reconnect to the other hub: buffered replay fills the gap in exact order, no duplicates."                                |
| 2:35 | Insights / summary highlights                                    | "Innings summaries carry exactly three evidence-linked highlights."                                                                         |
| 2:50 | Push / PWA / voice IF device-proven, else skip                   | Only narrate bonuses with real device evidence. If blocked, state it plainly in limitations instead.                                        |
| 3:00 | Architecture slide / repo                                        | "Two hubs, one ledger. 50-client public evidence is in the report; 100,000 fans is our scaling estimate, not a tested claim."               |

60-second cut: score moving, prediction, Ask answer + refusal,
disconnect/reconnect, closing architecture line.

## Screenshots plan (capture fresh on final build)

1. Mobile live hub with score, rates, recent balls, simulated label.
2. Desktop live hub three-panel layout.
3. Scorecard with batting/bowling/extras/partnerships.
4. Commentary timeline with filters.
5. Prediction card + leaderboard podium.
6. Fan chat with approved messages (no personal data).
7. Ask answer with as-of sequence + refusal example (two shots or split).
8. Insights charts with accessible table visible or noted.
9. Offline PWA saved score with timestamp (only if device-proven).
10. Wicket push notification (only if device-proven) / admin diagnostics.

Existing phase screenshot assets in the repo may be reused only if they
match the final build; otherwise recapture. Check every frame for secrets,
emails, tokens, and stale scores presented as current.

## Recording mechanics

- Record segments separately so one failure does not restart the take;
  keep raw files, export one MP4 (H.264, 1080p) plus captions/transcript.
- Narrate in English, short sentences; add Hindi UI moment if showing X9.
- File naming: `krikbuzz-demo-main.mp4`, `krikbuzz-demo-60s.mp4`,
  `screenshot-01-live-mobile.png` etc. Store outside Git unless portal
  requires repo assets; link from submission/README once hosted.
- Final check: play the exported file fully, verify links/QR if shown,
  confirm no credential or personal notification appears in any frame.

## Appendix: Signed-out browser checklist (NOT done yet - Arif)

1. https://krikbuzz.arrry.in/ desktop + mobile viewport: score visible
   under 3 s, no console errors, ball updates without refresh, nav links
   work, score matches /api/matches/demo.
2. /matches/demo: striker/non-striker/bowler correct vs API, on-strike
   indicator present.
3. Ball-by-ball + commentary: new ball about every 2.5 s, AI line or
   labelled fallback, wicket dismissal text human-readable.
4. Scorecard: both innings, extras, fall of wickets, yet-to-bat; numbers
   match API.
5. Login, place a prediction in an open window, wait for settlement
   (0/3/10) and leaderboard update; logout blocks protected actions;
   login again (session-revoked regression).
6. Chat signed-in: clean message posts, abusive message blocked, refresh
   persistence, second tab/hub sync.
7. Ask: score question, "who is batting" (known gap), Hindi question;
   voice mic en-IN/hi-IN on a physical device, permission-denied path,
   spoken answer.
8. Summaries after innings end; insights replay scrubber, prev/next/
   slider, turning point, worm/run-rate; exit replay returns to live.
9. PWA install, cold open standalone, service-worker update; offline
   reload of / and /matches/demo, reconnect resumes live.
10. Push: /settings/notifications signed-in, enable, wicket notification
    arrives, click opens match; disable stops it.
11. Admin: guest and fan denied; admin overview/matches/simulator/
    moderation/users/system load; fan token on /api/admin/system = 403.
12. Physical mobile: no horizontal scroll, tap targets, chat keyboard,
    voice; screen-reader headings/live regions; Lighthouse PWA/a11y.
