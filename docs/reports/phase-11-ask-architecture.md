# PHASE-11 Ask the Match Architecture

1. Input validation (`AskQuestionRequestSchema`, 1–500 chars, strict body).
2. Security pre-screen (`INJECTION_RE`, `UNRELATED_SCOPE_RE`, `UNAVAILABLE_STAT_RE`).
3. Intent extraction (`AskIntentExtractor` with `GeminiProvider` -> `GroqProvider` -> `resolveDeterministicIntent`).
4. Snapshot execution (`executeGroundedAskQuery` in `Prisma.TransactionIsolationLevel.RepeatableRead`).
5. Deterministic English/Hindi template rendering from verified numbers.
6. Strict `{ answer }` JSON response with `X-Ask-Intent`, `X-Ask-Source-Seq`, `X-Ask-Cycle-Id`, `X-Ask-As-Of`, `X-Ask-Function` headers.
