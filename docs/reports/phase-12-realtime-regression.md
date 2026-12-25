# PHASE-12 Realtime Regression

- **Isolation**: Web Push scheduling uses a dedicated `destination: "push"` outbox event enqueued in the delivery transaction without any external HTTP call inside PostgreSQL, processed on a separate `krikbuzz_<env>_push-wickets` BullMQ queue isolated from AI commentary/summaries and realtime WebSocket fan-out.
- **Baseline**: `test:ws:50` / `test:realtime:mixed` will be re-run in the integrated Wave E gate after PHASE-14.
