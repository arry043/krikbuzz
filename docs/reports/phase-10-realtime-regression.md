# PHASE-10 Realtime Regression Baseline

- **Command**: `npm run test:realtime:mixed` (verified against `http://127.0.0.1:8080` with `api-a`, `api-b`, `simulator`, `relay`, `worker`, `postgres`, `redis`).
- **Isolation Guarantee**: Simulator and `delivery-writer.ts` never perform external AI requests or await BullMQ; AI work dispatches asynchronously via `outbox_events`.
