# ADR-007: Pure Deterministic Seeded Cricket Engine

- **Status**: Accepted
- **Date**: 2026-12-24
- **Phase**: PHASE-03 / PHASE-04

## Decision

Keep `@krikbuzz/cricket-engine` 100% pure (zero Prisma, Redis, NestJS, React, clock, or `Math.random()` dependencies). Use stateless `SplitMix32` over `(cycle.seed, match_state.rng_position)` so rollbacks never consume RNG state and any historical match can be reconstructed deterministically.
