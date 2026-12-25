# PHASE-12 PWA Architecture

- **Manifest**: `/manifest.webmanifest` served from `apps/web/public/manifest.webmanifest` and linked in `apps/web/src/app/layout.tsx`.
- **Icons**: `192x192`, `512x512`, `512x512` maskable (`#073C32` safe padding), and `180x180` Apple touch icon.
- **Service Worker**: Single coordinated `/sw.js` controlling `/` for both offline public shell caching and Web Push `push` / `notificationclick` lifecycle.
- **Installability**: `usePwa()` captures `beforeinstallprompt`, detects `display-mode: standalone`, and exposes `InstallAppButton` + controlled `SKIP_WAITING` updates.
