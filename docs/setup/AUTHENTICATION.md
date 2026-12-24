# Authentication & Session Architecture

## Overview

Krikbuzz Live implements Argon2id password hashing, short-lived `HS256` JWT access tokens, and PostgreSQL-backed rotating refresh token families.

## Password Security

- **Algorithm**: Argon2id (`argon2@0.45.3`)
- **Parameters**: `memoryCost = 65536` (64 MiB), `timeCost = 3`, `parallelism = 1`
- **Validation**: 8–128 characters; whitespace and Unicode preserved verbatim.

## Tokens & Sessions

- **Access Token**: Short-lived `HS256` JWT (`JWT_ACCESS_EXPIRES_IN=15m`), containing `sub`, `role`, `sid`, `iss` (`krikbuzz-live`), `aud` (`krikbuzz-api`), `iat`, `exp`. Returned as `{ "token": "...", "user": { ... } }` and held in memory only on the frontend.
- **Refresh Token**: 48-byte cryptographically random opaque token stored as an HMAC-SHA256 digest in `sessions.token_hash`. Delivered via `kb_refresh_token` (`HttpOnly`, `SameSite=Lax`, `Path=/api/auth`, `Secure` in production, 7-day default lifetime).
- **Session Hint Cookie**: `kb_has_session=1` (`Path=/`, `SameSite=Lax`) prevents unauthenticated guests from triggering unnecessary 401 refresh requests on public page loads.
- **Concurrent Refresh & Reuse Detection**: `consumeAndRotateSession` atomically claims the active token via `UPDATE ... WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()`. If an already-revoked token is presented, the entire token `family` is revoked and committed durably.

## Endpoints

| Method  | Path                | Access                  | Notes                                                                                   |
| ------- | ------------------- | ----------------------- | --------------------------------------------------------------------------------------- |
| `POST`  | `/api/auth/signup`  | Public (rate-limited)   | Creates `fan` only; rejects `role` injection (400); `409 EMAIL_TAKEN` on duplicate      |
| `POST`  | `/api/auth/login`   | Public (rate-limited)   | Constant-time unknown-email check; `401 INVALID_CREDENTIALS`                            |
| `POST`  | `/api/auth/refresh` | Cookie + trusted origin | Rotates refresh cookie and returns fresh access token                                   |
| `POST`  | `/api/auth/logout`  | Cookie + trusted origin | Idempotent; revokes family and clears cookies (204)                                     |
| `GET`   | `/api/auth/me`      | Bearer                  | Returns `{ user }` (`Cache-Control: no-store`)                                          |
| `PATCH` | `/api/auth/profile` | Bearer                  | Updates `name`, safe `http:`/`https:` `avatar`, and `preferences`; rejects `role` (400) |

## Rate Limiting

Redis-backed atomic Lua counter (`AuthRateLimitService`) limits `signup`, `login`, and `refresh` by hashed client IP and hashed normalized email (`AUTH_RATE_LIMIT_MAX=10`, `AUTH_RATE_LIMIT_WINDOW_MS=60000`), returning `429 RATE_LIMITED` with `Retry-After`. Fan chat's 5-per-10s limiter is separate and scheduled for PHASE-09.

## Development Sandbox Fan Logins

Seeded automatically in non-production environments (`NODE_ENV !== "production"`):

- `fan01@krikbuzz.test` / `KrikbuzzFan01!Demo`
- `fan02@krikbuzz.test` / `KrikbuzzFan02!Demo`
- `fan03@krikbuzz.test` / `KrikbuzzFan03!Demo`
