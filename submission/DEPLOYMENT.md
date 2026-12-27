# Deployment and recovery

The serving origin is [krikbuzz.arrry.in](https://krikbuzz.arrry.in). One Mumbai EC2 host runs the stack. Public HTTPS terminates at Caddy. PostgreSQL and Redis stay private. The migration container is a one-shot task.

For a local installation follow the [root setup](../README.md). For production use the [AWS runbook](../docs/AWS_DEPLOYMENT.md). The [backup procedure](../docs/BACKUP_AND_RESTORE.md) covers logical snapshots and application rollback. Never reseed a live match.

## After evaluation

Only after Arif confirms the evaluation has ended and authorizes cleanup, export and verify the final backup and evidence, record costs and credits, review volume retention, then remove the authorized compute, unused address, DNS and security resources. Retire unused keys and recheck billing. No cleanup is part of this submission.
