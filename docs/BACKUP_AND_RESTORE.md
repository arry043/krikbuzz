# Backup & Restore Runbook

## Automated Local/Host Backup

- Create logical snapshot: `npm run db:backup` (writes `tmp/backups/krikbuzz-backup-<timestamp>.sql` via `pg_dump --no-owner --no-acl`).
- Verify backup integrity: `npm run db:backup:verify`.
- Verify restore readiness: `npm run db:restore:check`.

## Restore Procedure (Isolated Target)

1. Stop `simulator`, `relay`, `api-a`, `api-b`, and `worker` before restoring.
2. Restore into a fresh PostgreSQL database: `psql "$TARGET_DATABASE_URL" < tmp/backups/krikbuzz-backup-<timestamp>.sql`.
3. Run `pnpm --dir packages/database exec prisma migrate status` to confirm schema alignment.
4. Restart services and verify `npm run deploy:smoke` and `npm run predictions:reconcile`.

## Production Compose rehearsal

Use the dc shell function from [production deployment](PRODUCTION_DEPLOYMENT.md). Check available disk, disable public writes and stop application writers for an exact before/after comparison. A live pg_dump is transactionally consistent but row counts queried outside that snapshot can move. Never publish dumps.

```sh
umask 077
dc stop simulator relay worker api-a api-b
dc exec -T postgres sh -c 'pg_dump -Fc --no-owner --no-acl -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$BACKUP"
sha256sum "$BACKUP" > "$BACKUP.sha256"
sha256sum -c "$BACKUP.sha256"
pg_restore --list "$BACKUP" > "$BACKUP.contents"
```

Use a unique path, verify all commands exited zero and copy the dump plus digest to approved encrypted storage. Before opening traffic schedule regular snapshots, define the recovery point and test retention. Daily logical snapshots alone risk a day of lost writes. Arrange continuous WAL archiving for a shorter recovery point.

On a **separate disposable PostgreSQL 17 instance** set PGSERVICE to its maintenance service, verify host and identity, and supply a new RESTORE_DB name. Keep the deployment stopped during a real recovery decision.

```sh
psql -XAtc 'select current_database(),inet_server_addr(),inet_server_port()'
createdb -T template0 "$RESTORE_DB"
pg_restore --exit-on-error --no-owner --no-acl -d "$RESTORE_DB" "$BACKUP"
```

Point DATABASE_URL only at that isolated target. Run `pnpm --dir packages/database exec prisma migrate status`, `pnpm db:verify:match` and `pnpm predictions:reconcile`. Check all table counts, migration rows, ball digest and sequence, innings scores, settlements, summary ownership, and outbox before starting one isolated writer with separate Redis and no provider credentials. Confirm its first seq is H+1. Never connect a rehearsal worker to production queues. Preserve the source unchanged if any check differs.

The local automated second restore uses a database named kr15restore on an explicitly labelled test volume. With TEST_DATABASE_URL pointing to that loopback source run `node scripts/verification/release/local.mjs restore kr15_27test kr15restore`. It creates a new database, compares all public table digests and records a single test write there. This small-fixture digest aggregates rows in memory. Use streamed comparison for large production tables.

## AWS production backup, rollback and cleanup (27 December 2026)

- Before any redeploy: take a fresh logical database backup, verify its
  checksum, copy it off-instance (owner Mac), and record timestamp,
  deployed SHA, size and checksum in the acceptance report. Verified
  pre-redeploy backup `step1-20261227-142117` exists on the server and
  the Mac (dump sha256 recorded in the final acceptance report).
- Preserve rollback image tags for the previous known-good release
  (for `33f9b54`: `rollback-33f9b54-20261227`, server tag
  `prod-33f9b54-20261227`). Roll back application containers first, one
  API hub at a time, verify health + WebSocket + simulator, then decide
  on schema. Prefer backward-compatible migrations so app rollback does
  not need a database rollback.
- Never restore over production demo history during evaluation without
  the owner's explicit approval; sequence history must not reset or
  truncate. Restore into an isolated target first and verify migration
  status, health/ready, simulator progress, WebSocket sequence
  continuity and prediction reconciliation.
- Preserve server `.env.production` across redeploys (chmod 600, never
  committed or printed), including `MODERATION_ALLOW_LOCAL_RULES=true`,
  the Gemini/Groq model settings and provider keys.
- Cleanup only after the owner confirms evaluation is finished: export
  backup/logs, record final credit balance and billed cost, remove or
  repoint the Cloudflare A record (leave unrelated records untouched),
  disable termination protection as part of the approved cleanup,
  terminate the instance, handle the EBS volume per the backup decision,
  release any detached public IPv4, delete the security group and key
  pair, revoke/rotate provider keys if unused, and confirm after
  24-48 hours that charges stopped and no Paid plan was ever accepted.
  Public identifiers are redacted in this document.
