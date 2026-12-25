# PHASE-09 Mixed Realtime Performance Baseline

- **Command**: `npm run test:realtime:mixed` (`tests/load/mixed-realtime.mjs`)
- **Environment**: Local Docker Compose (`proxy` -> `api-a` + `api-b` + `redis` + `postgres` + `simulator` + `relay`)
- **Measured Result**: `clients: 15`, `since: 9356`, `syncs: 15`, `ballEvents: 120` over 8,000ms.
