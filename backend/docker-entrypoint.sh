#!/bin/sh
set -eu
cd /app/backend
pnpm exec prisma migrate deploy
pnpm exec tsx prisma/seed.ts
exec node dist/main.js
