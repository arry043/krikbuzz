# Known Limitations - Krikbuzz Live (27 December 2026)

## Product and data

- The match is a fictional simulation (India vs Australia), labelled
  "Simulated live". No real-world scores, betting, or external live feed.
- One continuous public fixture (`demo`); records and channels are
  match-isolated in design, but only the demo match is operated publicly.
- Ask the Match answers from allowlisted grounded intents only. There is no
  current-batters intent, so "who is batting?" is not answered with names;
  score answers are deterministic templates by design. Unsupported,
  historical, future, or fabricated-fact questions are refused.
- AI commentary can lag a ball; factual pending text shows first and is
  replaced by validated AI text. Pending/fallback rows do not count as AI
  coverage. Gemini free-tier quota returned 429 RESOURCE_EXHAUSTED on
  27 Dec, so cycles 11-14 were fallback-heavy (0/50 AI in the latest-50
  windows checked); scoring and factual lines were unaffected. Groq
  structured commentary failed its reasoning token budget; the
  `reasoning_effort: low` fix is in the final code. Innings summaries:
  26/26 ready with exactly three highlights, provider attribution partial
  (some paragraphs are the deterministic template).
- Moderation: clean chat falls back to local deterministic rules if both AI
  providers fail (production decision). Rule-based checks can miss novel
  abuse and can false-positive; admin report/remove/restrict remains the
  backstop.

## Verification gaps (final, 27 December 2026)

- Public 50-client 600-second WebSocket measurement on AWS: PASS on
  `33f9b54` (see final acceptance report). The release verdict remains
  BLOCKED pending signed-out browser evidence and a human release decision;
  measurement PASS is not a release sign-off.
- Updated 510 inventory: 481 PASS / 3 FAIL / 7 PARTIAL / 6 NOT RUN /
  13 BLOCKED (see `docs/reports/PHASE-17-TEST-INVENTORY.md`).
- Moderation FAIL: spam/link messages and identical repeat messages were
  not blocked by local rules. Ask FAIL: "last 6 balls" unsupported and a
  future final-score question was answered with the current score instead
  of a refusal. AI FAIL: whole-cycle AI commentary coverage during Gemini
  quota exhaustion.
- Push (B1) real background notification, installed PWA offline cold-open
  (B2), physical microphone voice Ask (B3), and manual screen-reader pass:
  BLOCKED pending a physical device. VAPID is configured in production;
  delivery is not device-proven. Automated equivalents are separate evidence.
- Signed-out browser walkthrough, screenshots and demo recording were not
  completed by the verification agents; the checklist and demo script are
  in `docs/HACKATHON_SUBMISSION.md`.
- Session rotation bug (`Session has been revoked or expired` in an open
  tab after refresh elsewhere) was root-caused and fixed with
  refresh-and-retry plus a cross-tab refresh lock; see acceptance report.

## Architecture and scale

- Two API hubs share one EC2 host, one PostgreSQL, one Redis: cross-process
  fan-out and replay are demonstrated, cross-host availability is not.
  Host failure takes the demo down; local Docker is manual fallback only.
- 100,000-fan numbers are theoretical estimates (burst egress, slow
  readers, reconnect reads, chat amplification). They were NOT load-tested
  at that scale. Measured results are local 50-client baselines plus the
  public 50-client 600-second run; 100/500-client runs belong on controlled
  infrastructure.
- Chat broadcasting every message to every fan is the first scale risk
  after ball egress; room sharding/coalescing is future work.
- AI generation volume at 2.5 s cadence is about 34,560 commentary jobs/day
  before summaries/moderation/Ask; free-tier provider quotas can force
  fallback. Budget/backlog must be monitored during evaluation.
- AWS Free Plan: USD 100 credits verified, but credit-expiry vs 6-month
  plan-close wording must be reconciled in Billing. Hosting is planned for
  about one evaluation week, not indefinite production. Root MFA and
  billing alerts are pending owner action.
