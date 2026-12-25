# PHASE-09 Distributed Chat Rate-Limit Evidence

- **Test Suite**: `apps/api/src/modules/chat/tests/chat-distributed.test.ts` (`npm run test:chat`)
- **Mechanism**: Atomic Redis Lua sorted-set sliding window (`ZREMRANGEBYSCORE`, `ZCARD`, `ZADD`, `PEXPIRE`) on `rl:chat:<matchId>:<userId>` (`5` attempts / `10,000ms`).
- **Verified Cross-Instance Flow**:
  1. Attempt 1 (`api-a`): Abusive text -> `422 MESSAGE_BLOCKED` (still counted in sliding window).
  2. Attempts 2–5 (alternating `api-b` and `api-a`): Clean text -> `201 Created`.
  3. Attempt 6 (`api-b` within 10s): -> `429 RATE_LIMITED` with `Retry-After` header.
