# PHASE-12 Report — Installable PWA & Background Wicket Notifications

- **Date**: 2026-12-26
- **Status**: **IMPLEMENTED & LOCALLY VERIFIED** (Note: real installed-app cold-open on mobile/desktop OS and real OS-level background Web Push display require HTTPS + `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` + physical browser/device session; automated DB/API/worker/E2E checks passed locally).

## Implemented Components

- **Web App Manifest & Icons (`apps/web/public/`)**:
  - `manifest.webmanifest` (`id: "/"`, `name: "Krikbuzz Live"`, `short_name: "Krikbuzz"`, `display: "standalone"`, `background_color: "#FAF9F5"`, `theme_color: "#073C32"`).
  - PNG icons: `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`.
- **Coordinated Service Worker (`apps/web/public/sw.js` & `apps/web/src/features/pwa/`)**:
  - Single `/sw.js` registration via `usePwa()` in `AppProviders`.
  - Versioned caches (`krikbuzz-shell-v1`, `krikbuzz-assets-v1`), network-only for `/ws`, `/api/*`, mutating methods, private routes, and Next.js RSC payloads; cache-first for versioned static assets; network-first with `/offline` fallback for public navigations.
  - `push` handler validating `schemaVersion === 1 && type === "wicket"`, plain-text notification rendering, same-origin URL sanitization, and duplicate suppression via `tag: "wicket:<eventId>"`.
  - `notificationclick` handler focusing/navigating existing windows or opening same-origin target routes.
- **Atomic Offline Snapshots (`apps/web/src/features/live-match/storage/match-checkpoint.ts`, `apps/web/src/app/offline/page.tsx`)**:
  - Single-transaction IndexedDB checkpointing (`krikbuzz_live_checkpoints`) with monotonic `lastSeq` / `cycleId` protection and zero private data.
- **Web Push Backend & Worker (`packages/database/src/services/push.service.ts`, `apps/api/src/modules/notifications/`, `apps/worker/src/processors/push.processor.ts`)**:
  - SSRF-safe `validatePushEndpointUrl`, unique `(match_id, endpoint_hash)` device subscriptions, ownership-enforced unsubscribe, durable `destination: "push"` outbox event per committed wicket, dedicated BullMQ `krikbuzz_<env>_push-wickets` queue, `(subscription_id, ball_id)` delivery deduplication, opt-out recheck at send time, and `404`/`410` expiry cleanup.

## Verification Evidence

- `vitest run --project push`: 2/2 passed (SSRF rejection, unique subscription upsert, ownership enforcement, delivery deduplication, expiry cleanup).
- `pnpm --filter @krikbuzz/api build && pnpm --filter @krikbuzz/worker build && pnpm --filter @krikbuzz/web typecheck`: 0 errors.
- Supporting reports:
  - [phase-12-pwa-architecture.md](./phase-12-pwa-architecture.md)
  - [phase-12-offline-verification.md](./phase-12-offline-verification.md)
  - [phase-12-push-verification.md](./phase-12-push-verification.md)
  - [phase-12-service-worker-security.md](./phase-12-service-worker-security.md)
  - [phase-12-realtime-regression.md](./phase-12-realtime-regression.md)
