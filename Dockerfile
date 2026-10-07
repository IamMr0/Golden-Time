# syntax=docker/dockerfile:1

# Golden Time: production image (Next.js standalone server).
# Built and run by docker-compose.yml together with Postgres; see README "Run everything in Docker".

# Debian (glibc), matching the native binaries in package-lock.json (argon2, SWC, Tailwind, Lightning CSS).
FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# --- Dependencies (cached until package*.json changes) ---
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# --- Build. Also used by the compose "migrate" service, which needs drizzle-kit and tsx. ---
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# --- Runtime: only the standalone server and static assets ---
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# argon2 loads its platform binary with a dynamic require that file tracing can miss.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@node-rs ./node_modules/@node-rs

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/en').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
