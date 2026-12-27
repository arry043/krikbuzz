# Deployment Evidence and Capacity - Krikbuzz Live

Evidence as reported 27 December 2026. This note separates proven facts,
local measurements, public acceptance, and theoretical estimates.
No unexecuted test is marked PASS here.

## Proven in production (AWS, 27 Dec 2026)

- https://krikbuzz.arrry.in returned HTTP 200; `/api/health` ok;
  `/api/health/ready` ready (also fetched ready at 08:28 UTC crawl).
- Docker Compose stack healthy: postgres, redis, api-a, api-b, web, proxy;
  relay, worker, simulator running; migrate exited 0. Seed teams=2,
  players=22, demo initialized. Simulator advancing at 2500 ms.
- WebSocket `wss://krikbuzz.arrry.in/ws?matchId=demo&since=0` returned
  101 Switching Protocols at deployment verification.
- Fan chat clean/abuse/rate-limit verified live in English, Hinglish and
  Devanagari; spam/link and identical-repeat messages were NOT blocked
  (FAIL). Session rotation defect root-caused; refresh-and-retry fix in
  `760b934`, CI green, live browser retest pending Arif.
- Gemini `gemini-3.5-flash-lite`: commentary proven (35 ready rows after
  the model fix; cycles 5-10 majority AI), then free-tier quota 429
  RESOURCE_EXHAUSTED made cycles 11-14 fallback-heavy (0/50 AI).
- Groq `openai/gpt-oss-20b`: direct chat HTTP 200 proven; structured
  commentary failed its reasoning token budget, `reasoning_effort: low`
  fix in final code. Keys present in api-a/api-b/worker (never printed).
- Summaries 26/26 ready, exactly 3 highlights each; attribution partial.
- Security group: SSH single /32 only, 80/443 public, internal services
  not public. Cloudflare A record DNS-only to the EC2 IPv4.

## Measured locally (not public acceptance)

From the phase reports:

- Phase-04: 50-client WebSocket baseline 500/500 receipts (local Docker);
  engine benchmark 1,000 matches in 185 ms.
- Phase-05: dual-hub 50-client 500/500 receipts, max 77 ms (local).
- Phase-15/16 local notes per work report: 510-ID inventory with truthful
  states; local 50-client 10-minute zero missing/duplicate/reversed claim.
  These do not replace the public AWS run.

## Public acceptance (PHASE-16, on `33f9b54`)

50 clients, 600370 ms, 25/25 hub split, seq 3397-3637, 12000/12000
receipts, missing/duplicate/reversed/foreign 0, latency upper-bound max
693.62 ms (p50 400.91, p95 552.41, p99 597.87), cadence max 2526 ms,
cross-hub reconnect both directions PASS, RAM ~1.3 GB/7.8 GB, DB
connections <= 20, Redis <= 3.97 MB, restarts 0. Measurement PASS;
release verdict BLOCKED pending signed-out browser evidence and human
release decision. CI run `52085326159` success at `760b934`.

## Theoretical capacity - 100,000 fans (estimate, NOT tested)

Assumptions from architecture design: about 1 KB ball event every 2.5 s.

- Per burst: 100,000 x 1 KB = about 100 MB before framing/overhead.
- Average: about 40 MB/s for ball traffic alone.
- To land a burst inside the 1-second requirement needs >100 MB/s effective
  outbound capacity once overhead, commentary, chat, and reconnect traffic
  are included. Chat fan-out can exceed ball traffic quickly.
- First bottlenecks to measure: egress saturation, event-loop delay,
  per-socket backlogs/slow readers, reconnect replay reads, chat
  amplification, prediction settlement lock time, AI queue age/quota.
- Scale path: more gateway hosts/regions, serialize each event once per
  hub, partition by match and fan cohort, cache versioned snapshots,
  coalesce catch-up reads, bound slow readers with resumable disconnect,
  shard/coalesce chat and rank updates, scale AI/push workers separately,
  keep one authoritative sequence per match and one commentary generation
  per ball. Validate progressively at 100 and 500 clients on controlled
  infrastructure before any higher claim.

Never write "tested at 100,000 users" for this release.
