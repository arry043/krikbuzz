# PHASE-16 Local Release Rehearsal Report

- **Date**: 2026-12-27
- **Candidate SHA**: `58794803c67fbf99bd402b1fe45e466859c6e88d`
- **Local Rehearsal Classification**: **PASS (`measurement: PASS`)**
- **Public Acceptance Classification**: **BLOCKED — `OCI_CAPACITY_BLOCKED`** (No Oracle Cloud VM or public `https://krikbuzz.arrry.in` origin provisioned yet; localhost latency does not certify internet latency).

## 1. 50-Client, 10-Minute Local Baseline (`kr15_strict27`)

- **Artifact**: [local-50client-600s-verdict.json](./release/5879480/local-50client-600s-verdict.json)
- **Target**: `http://127.0.0.1:58580` (`25` clients on `api-a`, `25` clients on `api-b`)
- **Duration**: `600.057 s` (`S = 594`, `E = 833`, `239` deliveries)
- **Receipts**: `11,950` expected, **`11,950` unique received** (`0` missing, `0` duplicates, `0` reversals, `0` foreign/errors, `0` disconnects)
- **Generation Cadence**: min `2,500 ms`, p50 `2,505 ms`, p95 `2,510 ms`, max `2,535 ms` (zero gaps > 3,000 ms)
- **Corrected Latency**: min `34.76 ms`, p50 `67.84 ms`, p90 `88.65 ms`, p95 `95.73 ms`, p99 `121.95 ms`, **max `258.91 ms`**
- **Conservative Upper Bound**: min `58.50 ms`, p50 `99.51 ms`, p95 `132.65 ms`, p99 `155.41 ms`, **max `285.12 ms`** (worst pair: client `26`, `api-b`, `seq 714`, uncertainty `26.22 ms`; strictly `< 1,000 ms`)
- **Container RSS (post-run)**: ~`543 MiB` total across all 9 `kr15_strict27` containers (`postgres` 137.8 MiB, `web` 111.9 MiB, `api-a` 66.04 MiB, `api-b` 62.09 MiB, `relay` 60.61 MiB, `worker` 49.88 MiB, `simulator` 33.08 MiB, `redis` 12.64 MiB, `proxy` 9.27 MiB).

## 2. Cross-Hub Reconnect (`local-reconnect`)

- **Artifact**: [local-reconnect-diagnostic.json](./release/5879480/local-reconnect-diagnostic.json)
- Connected to `api-b` at `seq 563`, disconnected at `565`, reconnected to `api-a`, replayed `12` missed deliveries (`566–577`), received `3` live deliveries (`578–580`), total `15/15` matched against primary ledger with zero duplicates or gaps.

## 3. Extended 100-Client Capacity Check (`20s`)

- **Artifact**: [local-100client-extended-verdict.json](./release/5879480/local-100client-extended-verdict.json)
- `100` clients (`50` `api-a`, `50` `api-b`), `S = 849`, `E = 857`, `800/800` unique receipts, `0` missing/duplicates/reversals, max corrected `322.01 ms`, worst upper bound `357.72 ms`.

## 4. Supporting Artifacts

- [phase-16-capacity-100k.md](./phase-16-capacity-100k.md)
- [phase-15-16-walkthrough.md](./phase-15-16-walkthrough.md)
- Morning Deployment Runbook: [PRODUCTION_DEPLOYMENT.md](../PRODUCTION_DEPLOYMENT.md)
