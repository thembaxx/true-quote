# True Quote on the Next standalone output (next.config.ts: output "standalone").
# Plan 014 Option A: one machine, durable disk. DATA_DIR points at /data, which
# must be a mounted volume so the SQLite store and stream journals survive
# container replacement. Without the volume /api/health answers 503.
FROM node:22-alpine AS base
RUN corepack enable

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# No GOOGLE_GENERATIVE_AI_API_KEY is needed at build time; without it the
# comparison endpoint answers 503 at runtime and everything else still works.
RUN pnpm build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV DATA_DIR=/data
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs && \
    mkdir -p /data && chown nextjs:nodejs /data
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/.next/standalone ./
USER nextjs
VOLUME ["/data"]
EXPOSE 3000
CMD ["node", "server.js"]
