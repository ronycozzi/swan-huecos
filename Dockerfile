# Multi-stage build targeting Next.js's `output: "standalone"` bundle
# (next.config.ts). Not used by Vercel deploys — only relevant for
# self-hosted targets (Docker on a VPS, Railway, Fly.io, Render, etc).
# See docs/despliegue.md for the full runbook and which path applies.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Needed at build time for `prisma generate` (runs via postinstall) and for
# Next's static generation pass — not for anything that matters at runtime,
# since every page here is server-rendered per request.
ARG DATABASE_URL
ENV DATABASE_URL=${DATABASE_URL}
RUN npx prisma generate
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000
CMD ["node", "server.js"]
