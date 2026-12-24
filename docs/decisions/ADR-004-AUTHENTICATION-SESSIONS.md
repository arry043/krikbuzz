# ADR-004: Authentication, Rotating Refresh Sessions & RBAC

- **Status**: Accepted
- **Date**: 2026-12-24
- **Phase**: PHASE-02

## Context

Evaluator requirement M1 demands secure user registration, login, Argon2id password hashing, Bearer JWT authentication, server-side role enforcement (`fan` / `admin`), and protection against role escalation and token replay.

## Decision

1. **Passwords**: Hash with `argon2` (`argon2id`, 64 MiB, 3 iterations, parallelism 1), preserving whitespace and Unicode verbatim.
2. **Access Tokens**: Issue short-lived `HS256` JWTs (`15m` default) with `sub`, `role`, `sid`, `iss`, `aud`. Keep access tokens in memory only on the frontend (`useAuthStore`).
3. **Refresh Rotation**: Issue 48-byte opaque refresh tokens stored as HMAC-SHA256 digests in `sessions`, scoped to an `HttpOnly`, `SameSite=Lax`, `Path=/api/auth` cookie (`Secure` in production). Atomic `consumeAndRotateSession` revokes the entire token `family` on reuse or concurrent race loss and commits the revocation.
4. **Guest Hint**: Set a non-sensitive `kb_has_session=1` indicator cookie on login/signup/refresh so unauthenticated guests do not trigger spurious 401 refresh requests on public pages.
5. **Authorization**: Enforce `AccessTokenGuard` and `RolesGuard` globally in NestJS (`@Public()` opt-out), verifying live DB session validity and current DB user role on every protected request.

## Consequences

- Zero tokens are ever persisted in browser `localStorage` or `sessionStorage`.
- Stale admin JWTs are immediately rejected if an admin's role is downgraded in PostgreSQL.
- Concurrent refresh attempts cannot mint two independent valid successor tokens.
