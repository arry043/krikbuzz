# ADR-017: Atomic Redis Sliding-Window Chat Rate Limiting

- **Status**: Accepted
- **Date**: 2026-12-25
- **Phase**: PHASE-09

## Decision

Enforce `5` chat attempts per `10` seconds per `(matchId, userId)` across both `api-a` and `api-b` using an atomic Redis Lua sorted-set sliding window (`ZREMRANGEBYSCORE`, `ZCARD`, `ZADD`, `PEXPIRE`) on `rl:chat:<matchId>:<userId>`. Rejected/abusive attempts count toward the window, and the 6th attempt returns `429 RATE_LIMITED` with `Retry-After`.
