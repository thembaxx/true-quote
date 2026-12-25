# True Quote on the Next standalone output (next.config.ts: output "standalone").
# Plan 014 Option A: one machine, durable disk. DATA_DIR points at /data, which
# must be a mounted volume so the SQLite store and stream journals survive
# container replacement. Without the volume /api/health answers 503.
FROM node:22-alpine AS base
RUN corepack enable

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml ./
RUN if [ -f pnpm-lock.yaml ]; then \
      pnpm install --frozen-lockfile; \
    else \
      echo "ERROR: pnpm-lock.yaml not found. Commit pnpm-lock.yaml for reproducible release builds." >&2; \
      exit 1; \
    fi

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The operator contact channel is public build-time config (NEXT_PUBLIC_):
# the Privacy/Help pages and the PDF schedule print it, and POPIA rights
# requests have nowhere to go without it. Pass at build time, e.g.
#   docker build --build-arg REQUIRE_CONTACT_EMAIL=1 --build-arg NEXT_PUBLIC_CONTACT_EMAIL=privacy@example.co.za .
# (compose wires it from the host environment).
ARG NEXT_PUBLIC_CONTACT_EMAIL=""
ARG NEXT_PUBLIC_CONTACT_PHONE=""
ARG REQUIRE_CONTACT_EMAIL="0"
ENV NEXT_PUBLIC_CONTACT_EMAIL=$NEXT_PUBLIC_CONTACT_EMAIL
ENV NEXT_PUBLIC_CONTACT_PHONE=$NEXT_PUBLIC_CONTACT_PHONE
RUN if [ "$REQUIRE_CONTACT_EMAIL" = "1" ] && [ -z "$NEXT_PUBLIC_CONTACT_EMAIL" ]; then \
      echo "ERROR: NEXT_PUBLIC_CONTACT_EMAIL must be set for release builds." >&2; \
      exit 1; \
    fi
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
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health/live || exit 1
CMD ["node", "server.js"]
