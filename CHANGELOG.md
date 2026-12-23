# Changelog

All notable changes to Krikbuzz Live are documented in this file.

## [0.0.1] — 2026-12-23 (PHASE-00)

### Added

- Initialized Git repository on `main` with comprehensive `.gitignore`, `.dockerignore`, `.editorconfig`, `.npmrc`, `.nvmrc`, and Husky/lint-staged pre-commit hooks.
- Preserved all eight master specifications at the repository root.
- Configured pnpm `10.34.10` workspaces and Turborepo `2.11.17` with strict TypeScript `5.9.3`.
- Scaffolded 4 applications (`@krikbuzz/web`, `@krikbuzz/api`, `@krikbuzz/simulator`, `@krikbuzz/worker` with separate `worker` and `relay` entry points).
- Scaffolded 11 shared packages (`contracts`, `config`, `logger`, `database`, `redis`, `ui`, `cricket-engine`, `realtime`, `ai`, `eslint-config`, `typescript-config`).
- Implemented exact `GET /api/health` (`{"status":"ok"}`) and operational `GET /api/health/ready` endpoints in NestJS with Helmet, CORS, `X-Request-Id`, and standardized error responses.
- Implemented responsive Next.js App Router shell using approved Krikbuzz design tokens and live API connectivity verification.
- Added multi-stage ARM64/AMD64 Dockerfiles, `compose.yaml`, `compose.dev.yaml`, `compose.test.yaml`, and Nginx reverse proxy configuration.
- Added root-level npm/pnpm orchestration scripts (`setup`, `setup:env`, `doctor`, `verify:setup`, `dev`, `dev:stop`, `docker:*`, `check`, `clean`, `test:persistence`).
- Added unit and contract tests for `@krikbuzz/config`, `@krikbuzz/logger`, workspace exports, and health/readiness contracts.
- Added initial GitHub Actions CI workflow (`.github/workflows/ci.yml`).
- Added developer setup, Docker guide, and Phase-00 verification documentation.
