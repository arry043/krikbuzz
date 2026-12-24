# ADR-003: PostgreSQL 17.5 & Prisma 6.19.0 Persistence Architecture

- **Status**: Accepted
- **Date**: 2026-12-24
- **Phase**: PHASE-02

## Context

Krikbuzz Live requires ACID transactions, row-level `FOR UPDATE` locking, composite foreign keys, partial unique indexes, CHECK constraints, and an append-only immutability trigger on `balls` across `apps/api`, `apps/simulator`, and `apps/worker`.

## Decision

1. Pin `prisma` and `@prisma/client` to `6.19.0` inside `@krikbuzz/database` (`packages/database/`).
2. Materialize all 24 domain models in `schema.prisma` and append the mandatory PostgreSQL supplemental SQL (`DATABASE_SCHEMA.md` §3) to the initial version-controlled migration (`20261224104951_initial`).
3. Provide a single process-wide `PrismaClient` lifecycle (`getSharedPrismaClient`, `DatabaseService`) and explicit transaction/lock helpers (`lockMatchStateRow`, `lockOverRow`, `enqueueOutboxEvent`) without exposing Prisma to `apps/web`.
4. Orchestrate `prisma migrate deploy` via a dedicated one-shot `migrate` service in Docker Compose.

## Consequences

- Database invariants (normalized email, role values, over bounds, prediction settlement consistency, ball immutability) are enforced by PostgreSQL itself, independent of application code paths.
- Future phases (PHASE-03+) can immediately build scoring, replay, predictions, chat, and AI persistence on top of verified tables and lock helpers.
