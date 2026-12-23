# Changelog

All notable changes to Krikbuzz Live are documented in this file.

## [0.1.0] — 2026-12-23 (PHASE-01)

### Added

- Synchronized master specifications (`AGENTS.md`, `PRD.md`) with `DESIGN.md` V2.0 and `UI_UX_SPECIFICATION.md` V2.0; created [ADR-001](./docs/decisions/ADR-001-EDITORIAL-DESIGN-SYSTEM.md) and [ADR-002](./docs/decisions/ADR-002-SHARED-RUNTIME-CONTRACTS.md).
- Implemented full `@krikbuzz/contracts` Zod schemas: primitives, strict cursors, overs notation, error codes/responses, all 11 mandatory + 19 supporting REST interfaces, canonical `BallSchema` with invariants, and all 13 native WebSocket events with safe frame decoder.
- Added `AppApiException`, `ZodValidationPipe`, and `@RequestId()` decorator to `@krikbuzz/api`.
- Implemented `DESIGN.md` V2.0 editorial tokens (`#FAF9F5` paper, `#073C32` pitch green, `#FF9E42` marker, `#B31E33` live red, self-hosted Barlow Condensed, Source Sans 3, Noto Sans Devanagari), original cricket-ball seam `BrandMark`, Radix-backed accessible primitives, layout shell, and cricket UI components in `@krikbuzz/ui`.
- Implemented typed frontend API client (`ApiClientError`, timeouts, `AbortSignal`, runtime Zod validation, `Retry-After`, no mutation retries), TanStack Query keys/provider, Zustand connection/match/preferences stores, typed 23-route registry, editorial home shell, and dev-only `/dev/design-system` & `/dev/match-preview` routes.
- Expanded Vitest projects (`contracts`, `api-client`, `components`, `accessibility`), Playwright E2E + `axe-core` tests, `verify:contracts`, `verify:design`, `test:phase01`, and upgraded GitHub Actions CI.

## [0.0.1] — 2026-12-23 (PHASE-00)

### Added

- Initialized monorepo (`pnpm` workspaces, Turborepo, strict TypeScript, ESLint, Prettier, Husky), Dockerfiles, Compose stacks, Nginx proxy, `GET /api/health` & `/api/health/ready`, Next.js shell, idle simulator/worker/relay, orchestration scripts, initial CI, and documentation.
