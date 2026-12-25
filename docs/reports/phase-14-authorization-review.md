# PHASE-14 Authorization Review

- `@Roles("admin")` enforced server-side across all `/api/admin/*` endpoints via `AccessTokenGuard` + `RolesGuard`.
- Verified in `apps/api/src/modules/admin/tests/admin-authorization.test.ts`: guest returns `401`, fan returns `403`, admin returns `200`/`201`.
- `ChatService.postMessage` queries `users.restricted_until` in PostgreSQL so cross-instance mutes take effect immediately (`403 CHAT_RESTRICTED`).
