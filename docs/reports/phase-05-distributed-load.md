# PHASE-05 Distributed 50-Client WebSocket Load Baseline

> Local Docker multi-instance baseline (`api-a` + `api-b` behind Nginx on `ws://127.0.0.1:8080/ws`). Does not replace the PHASE-16 public production 50-client evaluation.

- **Nginx HTTP Hub Distribution (`realtime:verify`)**: `api-a: 5`, `api-b: 5` (10 probes)
- **Clients**: 50
- **Live Deliveries Observed**: 10 (after `since=1214`)
- **Expected / Actual Receipts**: 500 / 500
- **Missing / Duplicates / Reversed / Foreign**: 0 / 0 / 0 / 0
- **Connection Failures / Unexpected Closes**: 0 / 0
- **Latency (ms)**: `min=36`, `avg=55`, `p50=49`, `p95=75`, `p99=75`, `max=77`
