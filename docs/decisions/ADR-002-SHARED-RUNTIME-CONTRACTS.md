# ADR-002: Shared Runtime Contracts (`@krikbuzz/contracts`)

- **Status:** Accepted (PHASE-01)
- **Date:** 2026-12-23
- **Authority:** [API_CONTRACT.md](../../API_CONTRACT.md) · [PRD.md](../../PRD.md) · [ARCHITECTURE.md](../../ARCHITECTURE.md)

---

## Context

Both `apps/api` (NestJS), `apps/web` (Next.js + TanStack Query + Zustand), and future services (`apps/simulator`, `apps/worker`) exchange HTTP payloads and native WebSocket frames across strict evaluator interfaces. Using separate hand-written TypeScript interfaces in frontend and backend invites drift, silent field mismatches, and unchecked `unknown` JSON payloads.

## Decision

Centralize all wire schemas, domain primitives, error codes, and WebSocket protocol frames inside `packages/contracts` (`@krikbuzz/contracts`) powered by **Zod (`3.25.76`)**:

1. **Single Source of Truth:** Every DTO type is inferred via `z.infer<typeof Schema>`—never duplicated manually.
2. **Strict Input Validation:** All request schemas use `.strict()` so unknown input properties (and role-injection attempts on signup/profile) fail validation with HTTP `400` rather than being silently accepted.
3. **Evaluator Wire Invariants:**
   - Exact endpoint payloads with no global response envelope (`GET /api/health` → `{"status":"ok"}`).
   - Public `cycleId` is strictly a positive safe integer on the wire (internal DB UUIDs never leak).
   - Nonnegative safe integer `since` cursors without silent coercion to `0` on malformed strings; committed ball `seq` is a positive safe integer.
   - Canonical `BallSchema` reused across `/api/matches/:id/balls`, `POST /api/matches/:id/simulate`, and WebSocket `ball` frames, enforcing `runs === batRuns + extras`, legality rules for `wide`/`no_ball`/`bye`/`leg_bye`, dismissal consistency with `isWicket`, and overs formatting (`0.0`–`20.0`, legal balls `0`–`5` mid-over).
   - Prediction buckets strictly `"0-5" | "6-10" | "11+"` (ASCII hyphens on the wire) with status-to-points/resolvedSeq consistency invariants.
4. **Native WebSocket Discriminated Union:**
   - All 13 documented event frames (`ball`, `sync_complete`, `heartbeat`, `commentary`, `prediction_locked`, `over_complete`, `leaderboard`, `chat`, `chat_removed`, `innings_complete`, `innings_summary`, `match_complete`, `match_started`) validated as a discriminated union on `type`.
   - Safe decoder separates malformed JSON, malformed known events (controlled error), and unknown future event types (safely ignored per `API_CONTRACT.md` §1).

## Consequences

- `apps/api` validates incoming bodies/params/queries using a `ZodValidationPipe` backed directly by `@krikbuzz/contracts`.
- `apps/web` validates outgoing requests and incoming API responses at runtime inside `services/api/client.ts` without leaking server secrets or Prisma internals into the browser bundle.
- Schema validation tests (`npm run test:contracts`) stay cleanly separated from live server endpoint contract tests (`npm run test:contract`).
