# Krikbuzz Live operator runbook

**Production is live on AWS EC2 (ap-south-1) at https://krikbuzz.arrry.in** since 27 December 2026. This runbook is the generic operator procedure; the as-deployed AWS record is `AWS_DEPLOYMENT.md`, backup/rollback is `BACKUP_AND_RESTORE.md`, and final evidence is `reports/FINAL_ACCEPTANCE_REPORT_2026-12-27.md`. Never upgrade the AWS Free Plan to Paid and never terminate the instance without the owner's explicit approval. Production moderation uses `MODERATION_ALLOW_LOCAL_RULES=true` with verified provider verdicts first; AI models are `gemini-3.5-flash-lite` and `openai/gpt-oss-20b`, passed through Compose.

## Host and private build

1. After capacity returns, confirm the selected free allocation, regional policy, available block storage, public address and billing with the owner. Prefer 2 OCPUs and 12 GB for build headroom. The 1 OCPU and 6 GB fallback needs its own load test. Neither profile is certified. Use Ubuntu 24.04 ARM64 with persistent storage, clock synchronization, restricted SSH and inbound 80/443 only when authorized. Keep database, Redis, Docker socket and internal services private.
2. Confirm `uname -m` is aarch64. Check `timedatectl`, `df -h`, `free -h` and `nproc`. On a fresh Ubuntu host with the universe repository enabled, install the distribution packages. Do not mix Docker package sources.

```sh
sudo apt-get update
sudo apt-get install docker.io docker-compose-v2 git ca-certificates caddy
sudo systemctl enable --now docker
sudo docker compose version
```

3. Use an authorized Docker operator shell. Docker access is privileged. Transfer a reviewed Git bundle containing the local commit privately if the remote lacks it. On the source use `git bundle create /secure/krikbuzz.bundle main` after reviewing history. On the host use the bundle path or verified repository URL as SOURCE. Do not use a floating checkout.

```sh
SHA=58794803c67fbf99bd402b1fe45e466859c6e88d
git clone "$SOURCE" krikbuzz
cd krikbuzz
git checkout --detach "$SHA"
test "$(git rev-parse HEAD)" = "$SHA"
umask 077
cp infrastructure/production/env.production.example .env.production
chmod 600 .env.production
```

4. Populate the private file with a secure editor. Set APP_URL, APP_ORIGIN and NEXT_PUBLIC_API_URL to the exact HTTPS origin, NEXT_PUBLIC_WS_URL to the WSS origin. Use distinct high-entropy JWT_ACCESS_SECRET and JWT_REFRESH_SECRET, POSTGRES_USER, POSTGRES_DB, POSTGRES_PASSWORD, REDIS_PASSWORD and corresponding DATABASE_URL and REDIS_URL targeting service hosts postgres and redis. Use URL-safe values. Keep SIMULATOR_ENABLED=true, SIMULATOR_INTERVAL_MS=2500 and PROD_PROXY_PORT=8080. Review JWT expiry and auth limits. Set GEMINI_API_KEY, GROQ_API_KEY, AI_PROVIDER, AI_MODEL, AI_TIMEOUT_MS only within the approved provider plan. Defaults are GEMINI_MODEL=gemini-3.5-flash-lite, GROQ_MODEL=openai/gpt-oss-20b and AI_MODEL=gemini-3.5-flash-lite; production Compose passes all three through to api-a, api-b and worker. Production Compose passes MODERATION_ALLOW_LOCAL_RULES through to both hubs with a fail-closed default of false; set it to true in .env.production only as an explicit operator decision to allow local-rules moderation fallback. Without a working moderation provider and without that explicit opt-in, a clean chat message must return 503. Verify primary and secondary moderation before opening traffic. Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT for push. Remove unused admin placeholders. Never put private material in NEXT_PUBLIC variables or print resolved Compose configuration.

5. Keep the edge closed. Back up an existing ledger before upgrade. Build sequentially on constrained hosts. Check free memory and disk during builds and stop on pressure. Record all image digests and architecture. Preserve the current working images before replacing tags.

```sh
dc() { docker compose --env-file .env.production -f infrastructure/production/compose.prod.yaml "$@"; }
dc config -q
COMPOSE_PARALLEL_LIMIT=1 dc build
dc up -d --wait postgres redis
dc run --rm migrate
dc run --rm migrate pnpm --filter @krikbuzz/database exec prisma migrate status
# Only on first initialization, before the simulator starts
dc run --rm migrate pnpm exec tsx packages/database/prisma/seed/index.ts
dc up -d --no-build --wait
dc ps -a
dc images
dc exec -T proxy nginx -t
curl -fsS http://127.0.0.1:8080/api/health
curl -fsS http://127.0.0.1:8080/api/health/ready
curl -fsS http://127.0.0.1:8080/api/matches/demo
```

Migration 20261224104951_initial must be complete. Production seed creates no fan accounts. Provision isolated fans via signup and use [private administrator provisioning](setup/ADMIN_PROVISIONING.md) from a trusted Node 22.23.3 and pnpm 10.34.10 checkout with generated Prisma client, compiled packages and restricted database access. Verify fan and admin roles separately. Check 101 upgrades, both instance IDs, one simulator, increasing lastSeq, worker queue drain and relay publication. Services restart unless stopped, migration exits zero. Watch `docker stats`, `docker system df`, disk, restart counts, Redis memory, connections, pending outbox age and AI fallback rate. Readiness alone does not validate worker throughput.

## Authorized edge and acceptance

After approval, point the host A record at the verified public IPv4. Only add AAAA with working IPv6. Confirm resolution externally. On a dedicated host configure this Caddy site, preserving any unrelated configuration. Caddy terminates TLS and upgrades WebSockets to the loopback Nginx upstream. Allow ACME validation and certificate renewal. Check configuration with `sudo caddy validate --config /etc/caddy/Caddyfile` before `sudo systemctl reload caddy`.

```caddyfile
krikbuzz.arrry.in {
    reverse_proxy 127.0.0.1:8080
}
```

- Verify valid certificate, no challenges, exact health response and signed-out deep-link reload. Exercise signup, refresh, predictions, moderation, grounded Ask, refusal, historical recovery and the device checks. Record time, host region, exact SHA and rollback image digest.
- Use an independent measurement machine with Node, frozen pnpm install and libpq psql. Give an observer role SELECT on balls, players and match_cycles only through a private route to the primary. A loopback-only Compose port override with an authorized SSH forward is sufficient. Keep passwords in a private pgpass file. Confirm `psql -XAtc 'select pg_is_in_recovery()'` returns f. Measure clock stability and set a justified CLOCK_DRIFT_PPM. Export PGSERVICEFILE, PGSERVICE, RELEASE_RECORD and APP_SHA. The private JSON release record requires origin, sha, primary matching PGSERVICE, region, signedOutEvidence, rollbackDigest and frozen set to true.
- Only after public traffic authorization, set RELEASE_ORIGIN and AUTHORIZED_ORIGIN to the confirmed HTTPS origin. Run in order.

```sh
node tests/load/release/runner.mjs preflight
pnpm test:ws:public
FROM_HUB=api-a pnpm test:ws:public:reconnect
FROM_HUB=api-b pnpm test:ws:public:reconnect
```

Inspect each result before continuing. The full runner returns 1 for failed metrics and 2 for blocked or incomplete certification. Exit 2 alone proves nothing. Require a complete verdict.json with measurement PASS, signed-out browser evidence, unchanged identity, independent ledger comparison and a separate human release decision. Archive tmp/phase-16 privately along with timestamped server telemetry. Repeat the entire cohort after changes or clock uncertainty. Do not run stress profiles on the public origin.

## Backup and rollback

Follow [backup and restore](BACKUP_AND_RESTORE.md). Preserve the rendered image IDs, private configuration, schema version and a verified encrypted off-host backup before cutover. On failure stop ingress and writers, preserve logs and the latest ledger, and compare migration compatibility. With an unchanged schema use the last validated image set via a Compose override or rebuild its pinned SHA in a separate checkout with the same Compose project name and volumes. Validate before reopening. The earlier local 1b138de build shares the schema but has the push retry defect. No previously proven cloud release exists. For incompatible schemas restore into a separate database and reconcile every post-backup event before switching. Never roll back by deleting volumes or replaying seed over production.
