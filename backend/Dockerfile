FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.26.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY shared/package.json shared/package.json
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN pnpm install --frozen-lockfile --filter @skynova/backend...

COPY shared shared
COPY backend backend
RUN pnpm --filter @skynova/shared build \
  && pnpm --filter @skynova/backend exec prisma generate \
  && pnpm --filter @skynova/backend build

WORKDIR /app/backend
CMD ["sh", "docker-entrypoint.sh"]
