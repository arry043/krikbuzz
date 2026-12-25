# PHASE-12–14 Performance Summary

- **Realtime Isolation**: Wicket push scheduling uses an asynchronous `destination: "push"` outbox event and a dedicated BullMQ `push-wickets` queue, keeping the authoritative delivery transaction and WebSocket fan-out unblocked.
- **Data Saver**: `dataSaver: true` disables decorative score animations and non-essential polling while preserving WebSocket delivery receipts.
- **Route Isolation**: Chart rendering on `/matches/[id]/insights` is isolated from `/` and `/matches/[id]`.
