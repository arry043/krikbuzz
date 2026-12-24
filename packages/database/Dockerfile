# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN apk add --no-cache tini && \
    corepack enable && \
    corepack prepare pnpm@10.34.10 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc turbo.json tsconfig.json ./
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/config/package.json ./packages/config/
COPY packages/logger/package.json ./packages/logger/
COPY packages/database/package.json ./packages/database/
COPY packages/redis/package.json ./packages/redis/
COPY packages/cricket-engine/package.json ./packages/cricket-engine/
COPY packages/realtime/package.json ./packages/realtime/
COPY packages/ai/package.json ./packages/ai/
COPY packages/ui/package.json ./packages/ui/
COPY apps/web/package.json ./apps/web/
COPY apps/api/package.json ./apps/api/
COPY apps/simulator/package.json ./apps/simulator/
COPY apps/worker/package.json ./apps/worker/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store

FROM deps AS runner
COPY packages/database ./packages/database
COPY packages/contracts ./packages/contracts
COPY packages/cricket-engine ./packages/cricket-engine
COPY packages/typescript-config ./packages/typescript-config
RUN pnpm --filter @krikbuzz/database exec prisma generate && \
    pnpm turbo run build --filter=@krikbuzz/database...

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sh", "-c", "pnpm --filter @krikbuzz/database exec prisma migrate deploy && if [ \"$SEED_ON_MIGRATE\" = \"true\" ] && [ \"$NODE_ENV\" != \"production\" ]; then pnpm exec tsx packages/database/prisma/seed/index.ts; fi"]
