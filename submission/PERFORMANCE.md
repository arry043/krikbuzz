# Measured Performance & Scalability

All figures below separate **measured public runs**, **measured local Docker runs**, and **theoretical capacity estimates**. No 100,000-fan load test was executed.

## 1. Measured Public Baseline (AWS EC2, `33f9b54`)

- **Target**: `https://krikbuzz.arrry.in` (`m7i-flex.large`, 2 vCPU / 8 GiB, Mumbai `ap-south-1`, `api-a` + `api-b` behind Nginx + Caddy)
- **Clients**: 50 independent native WebSocket clients (`25` on `api-a`, `25` on `api-b`)
- **Duration**: `600,370 ms` (10 minutes) · **Sequence Window**: `3397 → 3637` (`240` deliveries)
- **Receipts**: `12,000` expected, **`12,000` unique received** (`0` missing, `0` duplicates, `0` reversed, `0` foreign)
- **Delivery Cadence**: max generation gap `2,526 ms` (under `3,000 ms` limit)
- **Latency Upper Bound (clock uncertainty included)**: `p50: 400.91 ms`, `p95: 552.41 ms`, `p99: 597.87 ms`, **max: `693.62 ms`** (strictly `< 1,000 ms`)
- **Cross-Hub Reconnect**: `api-a -> api-b` PASS, `api-b -> api-a` PASS (ordered `since` replay, zero gaps/duplicates)
- **Host Telemetry**: RAM `~1.3 GB / 7.8 GB`, PostgreSQL connections `<= 20`, Redis memory `<= 3.97 MB`, container restarts `0`

> Note: Code fixes after `33f9b54` (`3f58972`, `53f1b00`, `760b934`, `c55e4ae`, `b0d4503`, `4bef7e6`, `aa15002`) did not alter the WebSocket relay path, but the 10-minute 50-client public gate has not yet been re-run on the final commit.

## 2. Measured Local Docker Rehearsal (`5879480`)

- **50-client, 10-minute (`600.057 s`, `seq 594 → 833`)**: `11,950 / 11,950` unique receipts, `0` errors, max corrected `258.91 ms`, max upper bound `285.12 ms`, ~`543 MiB` total RSS across 9 containers.
- **100-client extended check (`20 s`, `seq 849 → 857`)**: `800 / 800` unique receipts, `0` missing/duplicates, max upper bound `357.72 ms`.

## 3. Theoretical 100,000-Fan Scaling (Not Load-Tested)

See [SCALABILITY.md](SCALABILITY.md) and [docs/reports/phase-16-capacity-100k.md](../docs/reports/phase-16-capacity-100k.md) for the horizontal hub-scaling model, Redis Pub/Sub fan-out bandwidth, and chat coalescing bottlenecks.
