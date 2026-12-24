# PHASE-05 Ordered Replay Evidence (Exact 120–126 Cross-Instance Scenario)

- **Test Suite**: `apps/api/src/modules/websocket/tests/distributed-realtime.test.ts` (`npm run test:ws:distributed`)
- **Scenario**:
  1. Client connects to `api-a` at `baseSeq` (`X-Instance-Id: api-a`) and disconnects.
  2. Server commits 5 deliveries (`baseSeq+1` .. `baseSeq+5`) via `commitNextDelivery`.
  3. Server commits 6th delivery (`baseSeq+6`).
  4. Client reconnects to `api-b` (`X-Instance-Id: api-b`) with `since=baseSeq` while `baseSeq+6` is injected onto `api-b` during replay/live transition.
- **Observed Client Delivery Order**: `[baseSeq+1, baseSeq+2, baseSeq+3, baseSeq+4, baseSeq+5, baseSeq+6]` followed by `sync_complete`, zero duplicates, zero missing sequences.
