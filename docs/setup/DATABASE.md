# Database Setup & Operations Guide

## Architecture

- **Engine**: PostgreSQL 17.5 (`postgres:17.5-alpine` in Docker Compose)
- **ORM & Migrations**: Prisma ORM `6.19.0` (`prisma@6.19.0` and `@prisma/client@6.19.0`)
- **Shared Package**: `@krikbuzz/database` (`packages/database/`)
- **Models**: All 24 planned models materialized in `packages/database/prisma/schema.prisma`, plus the mandatory PostgreSQL supplemental SQL in `packages/database/prisma/migrations/20261224104951_initial/migration.sql`.

## 24 Physical Tables

| Domain                    | Tables                                                       |
| ------------------------- | ------------------------------------------------------------ |
| Authentication & Users    | `users`, `sessions`                                          |
| Cricket Fixtures          | `teams`, `players`, `matches`, `match_cycles`, `match_state` |
| Delivery History          | `innings`, `overs`, `balls`                                  |
| Player Statistics         | `batting_stats`, `bowling_stats`, `partnerships`             |
| Predictions & Leaderboard | `predictions`, `leaderboard_entries`                         |
| Fan Community             | `chat_messages`, `moderation_logs`                           |
| Artificial Intelligence   | `commentaries`, `innings_summaries`, `ask_history`           |
| Notifications             | `push_subscriptions`, `notification_deliveries`              |
| Infrastructure & Auditing | `outbox_events`, `admin_audit_logs`                          |

## Key Safeguards

- `immutable_balls` trigger (`reject_ball_change()`) blocks `UPDATE` and `DELETE` on `balls`.
- Composite foreign keys `(cycle_id, match_id)` on `match_state`, `balls`, and `outbox_events` prevent cross-match cycle references.
- Partial unique indexes `one_open_cycle` and `one_open_window` enforce at most one active cycle per match and one open prediction window per cycle.
- `users` CHECK constraints enforce normalized lowercase trimmed email, `fan`/`admin` roles, and 1–50 character trimmed display names.
- `leaderboard_entries` CHECK enforces `points = 10*exact + 3*close` and non-negative counters.

## Root Commands

```sh
npm run db:validate      # Validate Prisma schema
npm run db:generate      # Generate Prisma Client (6.19.0)
npm run db:deploy        # Apply committed migrations (prisma migrate deploy)
npm run db:status        # Inspect migration status
npm run db:seed          # Run idempotent demo seed
npm run db:check         # Verify PostgreSQL connectivity and table count
npm run db:verify        # Verify demo match, 2 teams, 22 players, and initial state
npm run db:constraints   # Inspect pg_constraint, pg_indexes, and immutable_balls trigger
```

## Docker Migration Workflow

`compose.yaml` defines a one-shot `migrate` service (`packages/database/Dockerfile`) that waits for `postgres` health, runs `prisma migrate deploy`, and exits with code 0 before `api-a`, `simulator`, `worker`, or `relay` start. In development (`compose.dev.yaml`), `SEED_ON_MIGRATE=true` also runs the idempotent seed.
