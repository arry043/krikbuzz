# Live Fan Chat & Multilingual Moderation (PHASE-09)

## Endpoints

- `POST /api/matches/:id/chat` (Bearer) — rate-limited (`5` attempts / `10s` per `matchId:userId`), moderated before persistence or broadcast (`201` approved, `422 MESSAGE_BLOCKED`, `429 RATE_LIMITED` with `Retry-After`, `503 MODERATION_UNAVAILABLE`).
- `GET /api/matches/:id/chat?before=<cursor>&limit=50` (Public) — returns approved, non-removed messages.
- `POST /api/matches/:id/chat/:messageId/report` (Bearer) — records fan report in `moderation_logs`.
- `DELETE /api/matches/:id/chat/:messageId` (Admin Bearer) — soft-deletes message (`removed_at`), logs `AdminAuditLog`, and emits `chat_removed` over WebSocket.

## Realtime Events

- `chat` — emitted via transactional outbox + Redis to both `api-a` and `api-b` only after PostgreSQL commit; deduplicated by `message.id`.
- `chat_removed` — removes deleted message from connected clients immediately.

Promotional language combined with a link is blocked before generation. Other links remain subject to moderation. After approval, the API serializes posts per match and author with a PostgreSQL transaction advisory lock. A case, whitespace, zero-width or Unicode compatibility variant of a post within ten seconds returns 422 MESSAGE_BLOCKED and logs a spam rejection. Failed attempts still consume rate capacity. Production requires MODERATION_ALLOW_LOCAL_RULES=false. During provider outages clean chat may return 503. Isolated tests may explicitly enable the less capable local rules.
