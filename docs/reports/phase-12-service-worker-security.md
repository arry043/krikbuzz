# PHASE-12 Service Worker Security Review

- **Cache Exclusion**: `/api/*`, `/ws`, non-GET methods, RSC payloads (`RSC: 1` or `_rsc`), and authenticated routes (`/profile*`, `/settings*`, `/admin*`, `/login`, `/signup`) are strictly excluded from Cache Storage.
- **IndexedDB Privacy**: Only public `MatchSummary` and public `Ball` records are persisted; no access tokens, refresh tokens, private predictions, or push auth secrets are stored in checkpoints.
- **Push URL & Payload Safety**: `sw.js` enforces `schemaVersion === 1 && type === "wicket"`, plain-text notification fields, and same-origin relative URLs (`url.startsWith("/") && !url.startsWith("//")`).
