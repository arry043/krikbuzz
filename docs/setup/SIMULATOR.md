# Simulator & Authoritative Delivery Writer Guide

## Overview

`apps/simulator` drives the continuous `demo` T20 match (`India vs Australia`) at a 2,500 ms interval (`SIMULATOR_INTERVAL_MS=2500`) without requiring connected browsers.

## Architecture

1. **Due-Time Loop**: Non-overlapping `while (!shuttingDown)` loop in `apps/simulator/src/main.ts`.
2. **Row Locking**: Calls `commitNextDelivery()` (`@krikbuzz/database`), which acquires `SELECT ... FROM match_state WHERE match_id = $1 FOR UPDATE`, rechecks `next_due_at <= NOW()` against database time, and locks the current `overs` row.
3. **Deterministic Generation**: Uses `createDeterministicRng(cycle.seed, state.rng_position)` (`SplitMix32`) and `generateT20DeliveryOutcome()`. Failed/rolled-back transactions never advance `rng_position` or `last_seq`.
4. **Atomic Persistence**: Inserts immutable `balls`, updates `overs`, `innings`, `batting_stats`, `bowling_stats`, `partnerships`, `match_state`, and `outbox_events` in one ACID transaction.

## Commands

```sh
npm run simulator:status      # Live match state, seq, and outbox pending count
npm run simulator:verify      # Reconcile seq continuity and scorecard totals
npm run simulator:benchmark   # 1,000-match deterministic engine benchmark
```
