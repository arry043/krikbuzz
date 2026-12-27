# PHASE-16 Capacity Estimate for 100,000 Concurrent Fans

> **Methodological Note**: Local MacBook Air M4 measurements (Docker loopback) are **measured local baselines** only. All 100,000-fan numbers below are **theoretical calculations and extrapolated engineering estimates**, not measured capacity.

## 1. Measured Local Baseline (`kr15_strict27`, ARM64 Docker)

- **Topology**: 2 NestJS API hubs (`api-a`, `api-b`), 1 Nginx proxy, 1 PostgreSQL 17.5, 1 Redis 7.4, 1 Simulator, 1 Relay, 1 Worker, 1 Next.js Web.
- **Measured Fan-Out**:
  - `10` clients (`smoke.json`): `51.82 ms` max corrected latency, `73.62 ms` worst upper bound, `0` missing/duplicate/reversed.
  - `50` clients, `600s` (`PHASE-16 local rehearsal`): see `PHASE-16-LOCAL-REHEARSAL-REPORT.md` for exact measured `S`, `E`, percentiles, and container RSS/CPU.
- **Average `ball` JSON frame size**: ~`450–550 bytes` on wire.

## 2. Extrapolated Requirements for 100,000 Concurrent Fans

- **WebSocket Connections**: `100,000` concurrent sockets.
  - At `~10,000–15,000` active sockets per Node.js (`ws`) hub process (conservative event-loop & file-descriptor budget), **8–10 API hub replicas** behind L4/L7 load balancers are required.
- **Fan-Out Message Volume & Egress**:
  - At `1` delivery every `2.5s`: `40,000 frames/sec` (`100,000 / 2.5s`) during steady play, plus chat/commentary/leaderboard frames (~`60,000–80,000 frames/sec` peak).
  - Raw payload egress: `40,000 × 550 B ≈ 22 MB/s` (`~176 Mbps`) steady, `~350–450 Mbps` peak including TLS & TCP/WS framing.
- **Redis Pub/Sub**:
  - Only `1` publisher (`relay`) publishing `~0.4–2 msgs/sec` to `8–10` subscribed hub instances (`~20 fan-out deliveries/sec` on Redis) — Redis Pub/Sub is NOT the bottleneck.
- **PostgreSQL Primary & Reconnect Storms**:
  - Authoritative writes remain `~0.4 deliveries/sec` + predictions + chat (`< 200 writes/sec` steady).
  - **Reconnect storm risk**: If 100,000 clients reconnect simultaneously after a hub/edge blip, `GET /api/matches/demo/balls?since=...` or WS replay queries would hit PostgreSQL unless **read replicas + Redis/edge caching of recent `balls` windows** are used.
- **Summary**: A single Oracle Free Tier ARM64 VM (1–2 OCPUs, 6–12 GB RAM) **cannot** support 100,000 concurrent fans; horizontal hub scaling (8–10+ instances), TLS offload, and read-replica/Redis replay caching are required.
