# PHASE-12–14 Cross-Phase Integration Report

- **Scope**: Integrated PWA + Web Push (`PHASE-12`), Historical Replay + Deterministic Analytics + Public Sharing (`PHASE-13`), and Profile/Preferences/i18n/Shortcuts/Data Saver/Diagnostics/Admin (`PHASE-14`) onto the PHASE-00..11 foundation.
- **Key Integration Points**:
  - Single coordinated `/sw.js` owns both public shell caching and `push`/`notificationclick` wicket navigation into `?cycle=<cycleId>&seq=<seq>`.
  - `LiveMatchView` separates historical `?cycle=&seq=` snapshots from `useLiveMatchStore`'s live WebSocket cursor and disables historical predictions.
  - `AdminController` and `ChatService` share PostgreSQL `users.restricted_until` and `AdminAuditLog` across both `api-a` and `api-b`.
