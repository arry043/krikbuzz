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
