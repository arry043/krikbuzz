# PHASE-07 Prediction Concurrency Evidence

- **Test Suite**: `packages/database/tests/integration/predictions-race.test.ts` (`npm run test:predictions:race`)
- **Connections**: Two independent `PrismaClient` pools (`prismaA`, `prismaB`) targeting PostgreSQL.
- **Verified Cases**:
  - **Case B (First-Attempt Lock)**: First delivery of Over 1 transitions `overs.first_seq` from `NULL` and `status` from `"open"` to `"started"`, rejecting subsequent `submitPredictionAtomic` for Over 1 with `409 PREDICTION_CLOSED`.
  - **Case C (Concurrent Duplicate)**: `Promise.allSettled` across `prismaA` and `prismaB` for the same fan/cycle/innings/over produces exactly 1 `fulfilled` row and 1 `409 DUPLICATE_PREDICTION`.
  - **Case D (Multi-Fan)**: Independent fans concurrently picking the same open over both succeed.
  - **Case E (Stale Cycle Guard)**: Passing `cycleIdGuard: 999` rejects with `409 STALE_CYCLE`.
