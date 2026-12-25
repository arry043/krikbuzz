# PHASE-12–14 Security Review

- **SSRF Protection**: `validatePushEndpointUrl` rejects `http:`, URL credentials, `localhost`, `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, and private/link-local IPv6 ranges.
- **Cache & Offline Isolation**: `sw.js` never caches `/api/*`, `/ws`, non-GET, RSC payloads, or `/profile*`, `/settings*`, `/admin*`, `/login`, `/signup`. IndexedDB checkpoints store only public match/ball data.
- **RBAC Enforcement**: All `/api/admin/*` endpoints require `@Roles("admin")` verified by `AccessTokenGuard` + `RolesGuard`; `listAdminAccounts` excludes `password_hash`, sessions, and push secrets.
- **Idempotency & Audit**: `executeAuditedSimulatorStep` checks `AdminAuditLog` `commandId` before committing and records every moderation/restriction/step action.
