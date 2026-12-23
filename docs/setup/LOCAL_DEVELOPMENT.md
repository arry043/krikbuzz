# Local Development Guide

This guide covers running **Krikbuzz Live** in Host Development mode (`npm run dev`).

## First-Time Setup

```sh
corepack enable pnpm
npm run doctor
npm run setup
```

`npm run setup` is idempotent:

- Generates `.env` (mode `0600`) with random local secrets if missing.
- Never rotates existing secrets or overwrites manually configured values.
- Automatically chooses `POSTGRES_PORT=5433` or `REDIS_PORT=6380` in your local `.env` if `5432` or `6379` are already occupied by unrelated host processes.
- Installs workspace dependencies via `pnpm`.
- Validates workspace packages and Docker Compose config.

## Running Host Development Mode

Make sure the full Docker stack is stopped first:

```sh
npm run docker:down
npm run dev
```

What `npm run dev` does:

1. Checks Docker daemon availability and verifies no conflicting full Docker stack is running.
2. Starts `postgres` and `redis` containers and waits until both report healthy.
3. Builds shared workspace packages (`@krikbuzz/*`).
4. Launches `api`, `web`, `simulator`, `worker`, and `relay` on the host with hot reload and prefixed logs.
5. Waits for real `GET /api/health` and `GET /` responses before printing `READY`.
6. Gracefully terminates all managed child processes on `Ctrl+C`.

### Running Individual Services

```sh
npm run dev:infra       # PostgreSQL & Redis only
npm run dev:api         # NestJS watch mode (http://localhost:4000)
npm run dev:web         # Next.js dev server (http://localhost:3000)
npm run dev:simulator   # Simulator idle watch process
npm run dev:worker      # Worker idle watch process
npm run dev:relay       # Outbox relay idle watch process
```

## Stopping Host Development

Press `Ctrl+C` in the terminal running `npm run dev`, or run:

```sh
npm run dev:stop
```

## Same-Origin API Routing

During host dev, `apps/web/next.config.ts` rewrites `/api/:path*` to `http://127.0.0.1:${API_PORT}/api/:path*` so browser requests remain same-origin on `http://localhost:3000`.

## Troubleshooting

- **Port conflict on 5432 or 6379:** Check `npm run doctor`. Update `POSTGRES_PORT` / `DATABASE_URL` or `REDIS_PORT` / `REDIS_URL` in `.env` — never kill unrelated local services.
- **Docker daemon unreachable:** Open Docker Desktop and retry `npm run doctor`.
- **Conflict error between host dev and full Docker:** Run `npm run docker:down` before `npm run dev`, or `npm run dev:stop` before `npm run docker:up`.
