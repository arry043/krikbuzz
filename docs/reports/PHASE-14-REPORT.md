# PHASE-14 Report — Profile, Personalization, Localization, Diagnostics & Administration

- **Date**: 2026-12-26
- **Status**: **IMPLEMENTED & LOCALLY VERIFIED** (Note: manual NVDA/VoiceOver screen-reader session remains **PENDING manual device check**; automated Playwright + `admin` + `i18n` suites passed locally).

## Implemented Components

- **Preferences, Localization & Shortcuts (`apps/web/src/app/settings/page.tsx`, `apps/web/src/features/i18n/messages.ts`, `apps/web/src/features/shortcuts/global-shortcuts.tsx`)**:
  - English (`en`) and natural Devanagari Hindi (`hi`) translations with zero raw keys.
  - Global keyboard shortcuts (`L`, `S`, `A`, `?`, `Escape`) guarded against inputs, `contenteditable`, dialogs, modifiers, and IME composition.
  - Functional Data Saver (`X10`) disabling decorative animations and background polling while keeping live WebSocket ball delivery intact.
- **Unified Notification Settings & Fan Diagnostics (`apps/web/src/app/settings/notifications/page.tsx`, `/settings`)**:
  - Real browser permission, VAPID configuration, device subscription status, and sanitized fan diagnostics copy.
- **Server-Enforced Admin Console (`packages/database/src/services/admin.service.ts`, `apps/api/src/modules/admin/`, `apps/web/src/app/admin/**`)**:
  - All 6 admin routes (`/admin`, `/admin/matches`, `/admin/simulator`, `/admin/moderation`, `/admin/users`, `/admin/system`), moderation report resolution, `CHAT_RESTRICTED` (403) enforcement in `ChatService`, sanitized account inspection, audited idempotent single-step simulator control, and live PostgreSQL/Redis/outbox/push operator diagnostics.

## Verification Evidence

- `vitest run --project i18n`: 1/1 passed.
- `vitest run --project admin`: 2/2 passed (401 guest, 403 fan, 200 admin, `CHAT_RESTRICTED` 403 + lift, single-step idempotency).
- Supporting reports:
  - [phase-14-route-matrix.md](./phase-14-route-matrix.md)
  - [phase-14-authorization-review.md](./phase-14-authorization-review.md)
  - [phase-14-profile-and-preferences.md](./phase-14-profile-and-preferences.md)
  - [phase-14-localization.md](./phase-14-localization.md)
  - [phase-14-data-saver.md](./phase-14-data-saver.md)
  - [phase-14-diagnostics.md](./phase-14-diagnostics.md)
  - [phase-14-admin-verification.md](./phase-14-admin-verification.md)
  - [phase-14-accessibility.md](./phase-14-accessibility.md)
