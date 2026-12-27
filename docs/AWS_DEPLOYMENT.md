# AWS Deployment - Krikbuzz Live

Production deployment as verified 27 December 2026. Public URL:
https://krikbuzz.arrry.in - Repository: https://github.com/arry043/krikbuzz

Public identifiers (account/instance/security-group IDs, public IP, operator /32) are intentionally redacted in this public document. Never commit keys, env values, or credentials.

## Account and cost guardrails

- AWS Free Plan account `krikbuzz-production` (ID `<redacted>`), root email
  on file with owner. USD 100 credits verified at signup, USD 0 used at that
  check. Credit expiry shown: 27 December 2027. A separate warning says the
  Free Plan closes after 6 months or when credits run out unless upgraded -
  reconcile both in Billing before relying on either beyond the evaluation
  week.
- NEVER upgrade to the Paid plan and NEVER terminate the instance without
  Arif's explicit approval. Keep hosting active through evaluation
  (approximately one week, subject to credits).
- Root MFA and billing/credit alerts: owner action, still pending. Alerts notify; they are not hard spending
  limits.

### Cost estimate (instance rate verified, total not yet billed)

Instance rate shown in console: USD 0.10075/hour (m7i-flex.large, Mumbai).
Instance-only: USD 2.42/day, USD 9.67/4 days, USD 16.93/7 days,
USD 72.54/30 days. USD 100 covers about 41 days instance-only.

Add on top, verify each in Billing/Cost Explorer (rates not verified here):
80 GiB gp3 EBS (80 x price-per-GiB-month), public IPv4 hourly charge while
attached (sensitivity: at a hypothetical USD 0.005/hour it would be
USD 0.12/day, USD 0.84/week - confirm the actual rate), data transfer out,
and any snapshot/backup storage. Actual billed amount must be read from
Billing; this document does not claim a final cost. Check credit balance
daily during evaluation week and record date, balance, and forecast.

## Instance

| Item                   | Value                                                                              |
| ---------------------- | ---------------------------------------------------------------------------------- |
| Instance               | `<instance-id>`, name `krikbuzz-production`, Running, 3/3 status checks passed     |
| Launch                 | 27 Dec 2026, 11:47:35 IST                                                          |
| Region / AZ            | ap-south-1 (Mumbai) / ap-south-1a                                                  |
| Type                   | m7i-flex.large, 2 vCPU, 8 GiB RAM, On-Demand                                       |
| AMI / OS               | am<instance-id>, Ubuntu Server 24.04 LTS amd64                                     |
| Storage                | 80 GiB gp3 root volume, encrypted                                                  |
| Public IPv4            | <ec2-public-ipv4> (DNS target; re-verify before any change)                        |
| IMDSv2                 | Required                                                                           |
| Detailed monitoring    | Disabled (paid)                                                                    |
| Termination protection | Enabled                                                                            |
| Key pair               | `krikbuzz-aws-production`; private key on owner's Mac only, never in Git/chat/logs |

## Network and security group

Security group `<security-group-id>` (`launch-wizard-1`), inbound only:

| Port    | Source                                                                                                                         | Purpose                 |
| ------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| TCP 22  | Owner Mac public IP /32 only (last reported <operator-ip>/32; ISP IPs change - update the single /32, never open SSH publicly) | Administration          |
| TCP 80  | 0.0.0.0/0                                                                                                                      | HTTP / certificate flow |
| TCP 443 | 0.0.0.0/0                                                                                                                      | HTTPS + WSS             |

Never expose: PostgreSQL, Redis, internal API ports, Nginx 8080 (bound to
127.0.0.1), Docker socket, simulator, relay, worker. Verified listeners:
SSH 22, Caddy 80/443, proxy 127.0.0.1:8080.

DNS: Cloudflare A record `krikbuzz.arrry.in` -> <ec2-public-ipv4>, DNS only,
TTL auto. Do not change proxy status or unrelated `arrry.in` records without
rechecking Caddy/HTTPS first.

## Stack and deployment shape

One Docker Compose production stack on the instance: postgres, redis,
api-a, api-b, web, proxy (healthy); relay, worker, simulator (running);
migrate (one-shot, exited 0). Caddy terminates HTTPS and reverse-proxies to
127.0.0.1:8080. Local Docker on the Mac is emergency fallback only, not a
second production deployment. Build natively on AMD64; never copy Mac ARM
artifacts, node_modules, or Prisma binaries to the server.

First AWS deployment verified at `33f9b54`. AI model defaults, Compose env
passthrough, fail-closed moderation and the web session refresh-retry fix
were committed afterwards (`760b934`); Phase-17 documentation and the final
acceptance report follow as docs-only commits. The production code SHA is
recorded in `docs/reports/FINAL_ACCEPTANCE_REPORT_2026-12-27.md`.

Environment lives in server `.env.production` (chmod 600, never committed or
printed). Non-secret production settings include:
`APP_URL`/`APP_ORIGIN`/`NEXT_PUBLIC_API_URL=https://krikbuzz.arrry.in`,
`NEXT_PUBLIC_WS_URL=wss://krikbuzz.arrry.in`, `SIMULATOR_INTERVAL_MS=2500`,
`PROD_PROXY_PORT=8080`, `MODERATION_ALLOW_LOCAL_RULES=true`,
`GEMINI_MODEL=gemini-3.5-flash-lite`, `AI_MODEL=gemini-3.5-flash-lite`,
`GROQ_MODEL=openai/gpt-oss-20b`. Secrets (database, Redis, JWT, provider
keys, VAPID) are injected on the server only. Note: an earlier draft said
preserve `MODERATION_ALLOW_LOCAL_RULES=false`; production intentionally
uses `true` so clean chat survives provider outage.

## Verify after any deploy or restart

1. `https://krikbuzz.arrry.in/` returns 200 signed out; deep link reload works.
2. `/api/health` returns `{"status":"ok"}`; `/api/health/ready` ready.
3. Simulator sequence advances about every 2.5 s; two consecutive balls seen.
4. WebSocket `wss://krikbuzz.arrry.in/ws?matchId=demo&since=0` upgrades (101)
   and ball seq increases without gaps.
5. Containers healthy; exactly one simulator; internal ports still private.
6. Chat clean message posts; Ask returns a grounded answer and a refusal for
   an unsupported question. Record UTC time and SHA with the check.

## Backup, rollback, cleanup

See `BACKUP_AND_RESTORE.md`. Summary: logical DB backup before risky
changes, retain a known-good image/SHA, roll back app before schema, and
clean up AWS resources only after Arif confirms evaluation is finished -
export data/logs, record final credit/cost, then terminate instance, handle
EBS volume per backup decision, release detached IPv4, remove DNS record,
revoke/rotate provider keys if unused, remove security group/key pair,
confirm no Paid upgrade was accepted.
