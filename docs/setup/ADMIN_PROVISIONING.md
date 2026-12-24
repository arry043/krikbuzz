# Private Administrator Provisioning

Administrators are never created via public signup, database seed fixtures, or unauthenticated HTTP endpoints.

## Provisioning an Administrator

Run from the repository root against the target environment:

```sh
npm run admin:create
```

The script prompts interactively for:

1. Administrator email
2. Administrator display name (1–50 characters)
3. Administrator password (hidden TTY input; never echoed or accepted via `--password` CLI flags)

For non-interactive automation in a secure shell, set `ADMIN_EMAIL`, `ADMIN_NAME`, and `ADMIN_PASSWORD` in the process environment without committing them.

## Safeguards

- Refuses to duplicate an existing email or silently promote an existing `fan` account.
- Hashes passwords with the shared Argon2id utility (`@krikbuzz/database`).
- Records an `admin.provisioned` entry in `admin_audit_logs`.

## Listing Administrators

```sh
npm run admin:list
```

Prints non-sensitive administrator metadata (`id`, `email`, `name`, `role`, `created_at`). Password hashes are never selected or printed.
