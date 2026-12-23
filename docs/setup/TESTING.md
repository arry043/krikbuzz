# Testing & Verification Guide

All test suites run from the repository root using either `npm run <cmd>` or `pnpm <cmd>`.

## Test Suites (PHASE-01)

| Command                      | Project / Scope                               | What It Verifies                                                                                                                                                                                  |
| ---------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:unit`          | Vitest `unit`                                 | `@krikbuzz/config`, `@krikbuzz/logger` redaction, workspace exports                                                                                                                               |
| `npm run test:contracts`     | Vitest `contracts`                            | `@krikbuzz/contracts` schemas: 11 mandatory + supporting REST contracts, `BallSchema` invariants, overs notation, buckets, 13 native WS events, unknown/invalid frames                            |
| `npm run test:contract`      | Vitest `contract`                             | NestJS HTTP endpoints (`GET /api/health`, `GET /api/health/ready`, `ZodValidationPipe`, `ApiExceptionFilter`)                                                                                     |
| `npm run test:api-client`    | Vitest `api-client`                           | Typed frontend API client (200, 204, malformed JSON, schema mismatch, timeout, abort, network failure, HTTP 4xx/5xx, `Retry-After`, no mutation retries)                                          |
| `npm run test:components`    | Vitest `components` (`jsdom`)                 | `@krikbuzz/ui` interactive primitives, Dialog focus restoration, PredictionPanel wire mapping, OverStrip wrapping, ScorecardTable                                                                 |
| `npm run test:accessibility` | Vitest `accessibility` (`jsdom` + `axe-core`) | `DESIGN.md` V2.0 token values, WCAG AA contrast ratios, zero legacy navy/lime colors, `axe-core` audit                                                                                            |
| `npm run test:e2e`           | Playwright (`chromium`)                       | Live `/` connectivity & failure handling, `/dev/design-system`, `/dev/match-preview` transitions, `axe-core` page audits, responsive overflow (`320`–`1440px`), keyboard SkipLink, reduced motion |
| `npm run test:persistence`   | Isolated Compose (`krikbuzz-test`)            | PostgreSQL row & Redis key survival across restarts                                                                                                                                               |

## Aggregate & Verification Commands

```sh
npm run verify:contracts   # Build/typecheck contracts + test:contracts + test:contract
npm run verify:design      # Verify DESIGN.md CSS tokens + no legacy colors + fonts + test:accessibility
npm run test:phase01       # Format + Lint + Build + Typecheck + all Vitest suites
npm run check              # Full quality gate
npm run verify:setup       # Live stack toolchain, env, Docker, Postgres, Redis, and HTTP proxy checks
```

## Browser Testing Prerequisites

```sh
npm run playwright:install   # Installs Chromium locally
npm run docker:dev           # Starts full dev stack on http://localhost:8080
npm run test:e2e             # Runs Playwright suite against http://localhost:8080
```

To run Playwright against a custom origin, set `PLAYWRIGHT_BASE_URL=http://localhost:3000`.
