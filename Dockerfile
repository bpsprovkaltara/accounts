# syntax=docker/dockerfile:1

FROM oven/bun:1.4.5-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run db:generate && bun run build

FROM base AS runner
ENV NODE_ENV=production PORT=3010 HOSTNAME=0.0.0.0
# The Prisma command from the lockfile, for the migrations at the start.
COPY --from=deps /app/node_modules /opt/prisma/node_modules
COPY --from=builder --chown=bun:bun /app/.next/standalone ./
COPY --from=builder /app/dist/cli.js ./cli.js
COPY --from=builder /app/prisma ./prisma
COPY prisma.config.docker.mjs ./prisma.config.mjs
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh

# Any answer means the server runs. A late Menara copy (503) must not restart it: logins still work.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:3010/api/health').then(r=>r.json()).then(h=>process.exit(h.database?0:1)).catch(()=>process.exit(1))"

USER bun
EXPOSE 3010
ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["bun", "server.js"]
