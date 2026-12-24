# PHASE-04 Early 50-Client Local WebSocket Fan-Out Baseline

> Local Docker baseline against `ws://127.0.0.1:8080/ws` (not a substitute for PHASE-16 public 50-client evaluation).

- **Clients**: 50
- **Live Deliveries Observed**: 10 (after `since=1214`)
- **Expected Receipts**: 500
- **Actual Receipts**: 500
- **Missing / Duplicates / Reversed / Foreign**: 0 / 0 / 0 / 0
- **Connection Failures / Unexpected Closes**: 0 / 0
- **Latency (ms)**: min=36, avg=55, p50=49, p95=75, p99=75, max=77
