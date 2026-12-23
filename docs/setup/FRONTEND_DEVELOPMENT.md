# Frontend Development Guide

## Architecture (`apps/web`)

- **Design System (`@krikbuzz/ui`):** Foundation primitives (Radix UI + CSS token variables), responsive shell (`AppShell`, `AppHeader`, `DesktopNavigation`, `MobileBottomNavigation`, `ResponsiveDrawer`, `StickyHeader`), and typed cricket components (`ScoreHeader`, `PlayerLedger`, `OverStrip`, `CommentaryTimeline`, `PredictionPanel`, `LeaderboardRow`, `ChatComposer`, `AskInput`, `ScorecardTable`).
- **Typed API Client (`apps/web/src/services/api/client.ts`):**
  - Same-origin requests by default (`/api/*`).
  - Validates payloads at runtime using `@krikbuzz/contracts` Zod schemas.
  - Supports `AbortSignal`, configurable timeouts, HTTP `204`, `X-Request-Id` extraction, `Retry-After` header parsing, and standardized `ApiClientError` (`http`, `timeout`, `aborted`, `network`, `invalid_json`, `invalid_response`).
  - Mutations never auto-retry; idempotent GET queries retry conservatively excluding `4xx` and `429`.
- **Query Keys (`apps/web/src/services/api/query-keys.ts`):** Scoped cleanly by `matchId`, `cycleId`, and `since` cursor (`queryKeys.matches.snapshot(id, cycleId)`).
- **Client State (`apps/web/src/stores/`):**
  - `useConnectionStore` — feed status (`live`, `connecting`, `catching_up`, `reconnecting`, `delayed`, `offline`, `replay`, `idle`) and `lastAppliedSeq`.
  - `usePreferencesStore` — language (`en` | `hi`), `reducedMotion`, `dataSaver`, `liveAnnouncements`, `keyboardShortcuts`, `voicePlayback`.
  - `useMatchStore` — authoritative match snapshot (starts `null`; populated once PHASE-03 stream arrives).

## Development-Only Design & Match Previews

Available only when `NODE_ENV !== "production"` (`apps/web/src/app/dev/layout.tsx` forces dynamic checks and returns HTTP `404` in production):

- `http://localhost:8080/dev/design-system` — Full color swatches, typography, brand marks, form states, overlays, and cricket components.
- `http://localhost:8080/dev/match-preview` — Interactive India vs Australia (`142/3` at `14.4 ov`, CRR `9.68`) illustrative fixture with state toggles (dot/single/four/six/wicket/wide/no-ball, prediction lock/settle, connection states, long names, Hindi commentary, reduced motion, sticky header).

> **Important:** The production home page (`/`) never displays fake cricket scores or illustrative preview fixtures; it renders truthful `PHASE-01` foundation status and live `GET /api/health` + `GET /api/health/ready` connectivity.
