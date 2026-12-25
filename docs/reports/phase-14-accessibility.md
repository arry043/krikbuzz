# PHASE-14 Accessibility Verification

- Automated `@axe-core/playwright` scans pass with 0 violations on `/`, `/matches`, `/matches/demo`, `/matches/demo/insights`, `/matches/demo/ask`, `/matches/demo/chat`, and `/matches/demo/predictions`.
- Charts on `/matches/[id]/insights` include equivalent semantic `<table>` representations with `<caption>` and column headers.
- Manual VoiceOver/NVDA screen-reader session remains **PENDING manual device check**.
