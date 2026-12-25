# PHASE-11 Grounding & Private History Evidence

- `executeGroundedAskQuery` binds all queries to a single `RepeatableRead` snapshot (`sourceSeq`) and never allows LLM-generated SQL or LLM-invented numbers.
- `AskHistory` rows are written only for authenticated users (`userId`), and `GET /api/matches/:id/ask/history` enforces strict `user_id` ownership (`Fan B` receives `0` items for `Fan A`'s questions).
- Questions and answers are never emitted to the public WebSocket channel.
