# Scaling beyond one host

The exercise at 100,000 fans is a capacity model. It has never been measured here. At one attempt every 2.5 seconds, an audience of 100,000 requires about 40,000 ball deliveries per second before chat, commentary or replay. At a hypothetical 1 KB per frame, payload alone is about 40 MB/s.

Split socket hubs across failure domains, keep a single fenced writer per match, partition subscriptions by match and bound slow-client buffers. Cache public snapshots by sequence. Stagger reconnects and protect replay reads from a sudden recovery surge. Scale worker queues independently of socket count.

Before increasing traffic, measure egress, heap per socket, event-loop delay, Redis saturation and replay query latency under controlled load. See the [capacity model](../docs/reports/phase-16-capacity-100k.md).
