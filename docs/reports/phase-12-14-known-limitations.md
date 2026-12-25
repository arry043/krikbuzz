# PHASE-12–14 Known Limitations & Blockers

1. **VAPID Keys & Real OS Background Push (`B1`)**: `.env` does not include `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`, and the automated environment has no physical mobile/desktop push service registration; real OS-level background notification display requires configuring VAPID keys on an HTTPS origin and testing in a regular browser session.
2. **Physical Installed-App Cold Open (`B2`)**: Automated Playwright verified `/manifest.webmanifest`, PNG icons, `/sw.js`, and `/offline`; cold-opening an OS-installed standalone app window offline requires a manual device check.
3. **Screen-Reader Session**: Automated `@axe-core/playwright` scans and semantic `<table>` chart equivalents passed; manual VoiceOver/NVDA walkthrough remains pending.
4. **Live Public Production Deployment**: Local Docker stack (`http://localhost:8080`) and GitHub Actions CI are verified; live public domain (`https://krikbuzz.arrry.in`) verification is separate.
