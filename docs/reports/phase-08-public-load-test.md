# PHASE-08 Public 50-Client Load Test

- **Status**: **BLOCKED / NOT RUN** (no public host deployed yet; external hosting/DNS credentials not configured).
- **Local Equivalent**: `npm run test:realtime:mixed` verified 15 concurrent WebSocket clients receiving `15/15` `sync_complete` and `120` `ball` events over `http://127.0.0.1:8080` proxy (`api-a` + `api-b`).
- **Next Action**: Once `https://krikbuzz.arrry.in` is deployed, execute `WS_TARGET_URL=wss://krikbuzz.arrry.in/ws npm run test:ws:public`.
