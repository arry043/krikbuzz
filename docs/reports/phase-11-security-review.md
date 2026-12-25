# PHASE-11 Security Review

- **Prompt & SQL Injection**: Pre-screened in `AskIntentExtractor` and structurally impossible in `executeGroundedAskQuery` (allowlisted `AskIntentType` -> typed Prisma queries only).
- **Private History**: `AskHistory` isolated by `user_id`; guest queries are not persisted.
- **Rate Limiting**: Distributed Redis Lua sliding window (`AskRateLimitService`) shared across `api-a` and `api-b`.
- **XSS / Markup**: All commentary, summaries, and Ask answers render as escaped React text nodes; HTML/markdown fences are rejected by validators.
