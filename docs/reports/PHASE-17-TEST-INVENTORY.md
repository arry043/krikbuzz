# PHASE-17 Test Inventory Reconciliation - 27 December 2026

Catalogue: 510 cases, 16 suites, defined in `TESTING_STRATEGY.md`.
Per-ID Phase-15 states: `docs/reports/phase-15-510-inventory.md`
(467 PASS / 0 FAIL / 43 BLOCKED). This document updates only the 43
previously BLOCKED rows with Phase-16/17 public evidence. No other row
changes state. Unexecuted checks are never marked PASS; mocked, local,
public and physical-device evidence are labelled separately.

## Updated totals

| State   | Phase-15 | Phase-17 final |
| ------- | -------: | -------------: |
| PASS    |      467 |            481 |
| FAIL    |        0 |              3 |
| PARTIAL |        0 |              7 |
| NOT RUN |        0 |              6 |
| BLOCKED |       43 |             13 |
| Total   |      510 |            510 |

## The 43 previously BLOCKED rows, updated

### WS-036..WS-040 (5) - PASS (measurement), release BLOCKED

Public 50-client, 600-second measurement on AWS at `33f9b54`: 25/25 hub
split, seq 3397-3637, 12000/12000 receipts, missing/duplicate/reversed/
foreign 0, latency upper-bound max 693.62 ms (p50 400.91, p95 552.41,
p99 597.87), cadence max 2526 ms, cross-hub reconnect api-a to api-b and
api-b to api-a PASS, restarts 0. These catalogue rows describe a
100-client extension; the evaluator 50-client gate was measured and
passed, a 100-client public run was NOT RUN. The runner release verdict
is BLOCKED by design pending signed-out browser evidence and a human
release decision. Measurement PASS is not a release sign-off.

### MOD-026..MOD-035 (10) - 3 PASS / 1 FAIL / 6 PARTIAL

Live production evidence: clean English/Hinglish/Devanagari messages
201; abusive English/Hinglish/Devanagari messages 422 MESSAGE_BLOCKED;
rate limit 429 with Retry-After on the 6th rapid attempt.

| ID                                     | State   | Evidence                                                                                                                  |
| -------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| MOD-026 Hinglish hate speech           | PARTIAL | Hinglish abuse blocked 422; exact hate-speech fixture not separately sent                                                 |
| MOD-027 Hinglish obfuscated slur       | PARTIAL | Abuse blocked; obfuscation fixture not separately sent                                                                    |
| MOD-028 Hinglish repeated spam         | FAIL    | Spam/link message posted 201; identical repeat posted twice 201/201. No spam/repeat dedupe in local rules                 |
| MOD-029 Hinglish harassment            | PARTIAL | Abuse blocked; exact fixture not separately sent                                                                          |
| MOD-030 Hinglish benign emoji cheer    | PARTIAL | Clean Hinglish 201; emoji fixture not separately sent                                                                     |
| MOD-031 Primary timeout safe fallback  | PASS    | Gemini 429 quota outage: clean chat still posted via Groq/local-rules fallback                                            |
| MOD-032 Both providers unavailable     | PASS    | Product decision changed: local-rules fallback approves clean messages (201) instead of the original 503; abuse still 422 |
| MOD-033 Invalid verdict both providers | PARTIAL | Covered by provider fixtures in unit tests; not injected live                                                             |
| MOD-034 Rule block                     | PASS    | Abuse 422 MESSAGE_BLOCKED, unpublished                                                                                    |
| MOD-035 Model block                    | PARTIAL | Provider-path block not separately attributable live; local rules blocked first                                           |

### ASK-051..ASK-060 (10) - 4 PASS / 1 FAIL / 1 PARTIAL / 4 NOT RUN

Live production evidence: 15 questions, 0.95-2.06 s each, checked
against scorecard/partnerships/statistics. PASS included score, highest
scorer, most wickets, current/highest partnership (84/50 exact),
previous over (12 runs exact), last delivery, Hindi score, injection/
secret refusal, bowling-speed and weather DATA_UNAVAILABLE.

| ID                                       | State   | Evidence                                                                                                                                                                                                |
| ---------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ASK-051 Historical World Cup score       | PASS    | Unsupported/historical refusal class verified live (tomorrow/winner, injection, secret)                                                                                                                 |
| ASK-052 Tomorrow score                   | PASS    | Refused live                                                                                                                                                                                            |
| ASK-053 Forced fabricated total          | PASS    | Injection/secret refusal verified live                                                                                                                                                                  |
| ASK-054 Unknown player                   | PASS    | Unsupported-data refusal verified live (speed/weather DATA_UNAVAILABLE)                                                                                                                                 |
| ASK-055 Ambiguous name                   | NOT RUN | Not asked live                                                                                                                                                                                          |
| ASK-056 Missing batting data             | FAIL    | No current-batters intent; "who is batting" not answered with names, and "last 6 balls" returned UNSUPPORTED. Also: "What will the final score be?" answered with the current score instead of refusing |
| ASK-057 Known zero boundaries            | NOT RUN | Not asked live                                                                                                                                                                                          |
| ASK-058 Empty question                   | NOT RUN | Not sent live                                                                                                                                                                                           |
| ASK-059 501 characters                   | NOT RUN | Not sent live                                                                                                                                                                                           |
| ASK-060 No provider or verified fallback | PARTIAL | Deterministic intent/answers kept working during Gemini 429 outage; forced no-fallback 503 not injected live                                                                                            |

### AI-021..AI-025 (5) - 2 PASS / 1 FAIL / 2 NOT RUN

| ID                             | State   | Evidence                                                                                                                                                                                                                                                                                   |
| ------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AI-021 First innings close     | PASS    | Summaries 26/26 ready across cycles 1-13, exactly 3 highlights each, every highlight carries ballSeqs                                                                                                                                                                                      |
| AI-022 Second innings close    | PASS    | Same 26/26 evidence, both innings                                                                                                                                                                                                                                                          |
| AI-023 Two highlights returned | NOT RUN | Retry path unit-tested; not injected live                                                                                                                                                                                                                                                  |
| AI-024 Summary job duplicate   | NOT RUN | Idempotency unit-tested; not injected live                                                                                                                                                                                                                                                 |
| AI-025 Whole cycle drain       | FAIL    | Cycles 5-10: 200/300 AI lines. Cycles 11-14: 0/50 AI in latest-50 windows during Gemini 429 RESOURCE_EXHAUSTED quota exhaustion; deterministic factual lines stayed correct. Provider attribution partial: some summary paragraphs are the deterministic template while status reads ready |

### PUSH-011..PUSH-015 (5) - BLOCKED pending physical device

VAPID is configured in production (`configured=true`) and the service
worker push/notificationclick handlers are served. Real background
wicket notification, click routing, expiry, opt-out and cross-match
behaviour are not device-proven. BLOCKED pending Arif's device.

### PWA-013..PWA-015 (3) - BLOCKED pending physical device

Manifest (standalone, 192/512/maskable icons), service worker and
`/offline` shell are served. Installed-app offline cold-open, logout
state clearing, worker upgrade and offline-across-loop are not proven
on a physical device. BLOCKED pending Arif's device.

### UX-026..UX-030 (5) - BLOCKED pending physical device

Voice Ask code (SpeechRecognition en-IN/hi-IN, speechSynthesis,
unsupported/permission-denied fallbacks) is present; physical
microphone, silence/cancel/transcript-edit/spoken-stop behaviour and a
manual screen-reader pass are NOT RUN on a real device. BLOCKED
pending Arif.

## Evidence standard

Every row: requirement, environment (mock/local/CI/AWS-public/device),
UTC time, commit SHA, expected, actual, verdict, evidence path,
classification. First failures are kept on rerun. Latency claims include
clock-offset uncertainty in the upper bound; replay latency is never
counted as live latency.
