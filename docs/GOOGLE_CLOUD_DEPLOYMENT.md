# Krikbuzz Live - Google Cloud Deployment Runbook

Oracle instructions remain in PRODUCTION_DEPLOYMENT.md. This runbook covers Google Cloud Compute Engine AMD64 deployment after Oracle capacity was blocked.

## Target

- Project: Krikbuzz Live
- VM: krikbuzz-production, asia-south1 Mumbai, e2-standard-4 preferred, e2-standard-2 fallback
- OS: Ubuntu 24.04 LTS x86-64, 80 GB balanced persistent disk
- Domain: https://krikbuzz.arrry.in
- Billing: $300 free trial credit only. Do not upgrade to paid billing without explicit authorization. Billing alerts are not hard limits.

## Network

- Allow TCP 80 and 443 public for HTTP, HTTPS, WSS and ACME.
- SSH restricted via IAP or authorized source IP only.
- Never expose PostgreSQL 5432, Redis 6379, internal API ports, Docker socket or worker ports.
- Production proxy publishes loopback only: 127.0.0.1:8080. Caddy terminates TLS and reverse proxies to 127.0.0.1:8080.

## Host preparation

Install Docker Engine and Docker Compose v2 from official Docker Ubuntu instructions, Git, Caddy and CA certificates. Verify uname -m is x86_64, CPU, RAM, disk and clock sync.

## Deploy

```bash
git clone https://github.com/arry043/krikbuzz
cd krikbuzz
git checkout <approved-deployment-sha>
cp infrastructure/production/env.production.example .env.production
chmod 600 .env.production
# Populate strong distinct secrets. Never commit .env.production.
docker compose -f infrastructure/production/compose.prod.yaml --env-file .env.production config --quiet
docker compose -f infrastructure/production/compose.prod.yaml --env-file .env.production up -d --build
curl -fsS http://127.0.0.1:8080/api/health
```

Build images natively on AMD64. Do not transfer Mac ARM64 node_modules, Prisma binaries or Docker images. Prisma Client must generate inside the Linux AMD64 build.

NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_API_URL and NEXT_PUBLIC_WS_URL are build-time values. Production defaults are https://krikbuzz.arrry.in and wss://krikbuzz.arrry.in. Verify the built web bundle contains no localhost browser origin.

## Verify

- All Compose services healthy, exactly one simulator.
- Both API hubs, WebSocket progression, Redis Pub/Sub, outbox relay and worker processing.
- DNS A record krikbuzz.arrry.in points to the VM external IPv4, unrelated records preserved.
- Valid TLS, HTTPS, WSS, same-origin API routing, signed-out access and deep-link reload.
- Run smoke and public WebSocket acceptance before classifying any test as PASS.

## Cleanup

Document every created resource and estimated daily cost. Delete VM, disk, static IP and firewall rules when trial deployment ends, before credit expiry, unless explicitly authorized to continue.
