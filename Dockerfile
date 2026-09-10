# Multi-stage build targeting Next.js's `output: "standalone"` bundle
# (next.config.ts). Not used by Vercel deploys — only relevant for
# self-hosted targets (Docker on a VPS, Railway, Fly.io, Render, etc).
# See docs/despliegue.md for the full runbook and which path applies.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# `npm ci` runs the `postinstall` script (`prisma generate`), which needs the
# schema present — only that one file, not the whole `prisma/` tree with
# migrations, is needed for this stage.
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The generated client from the `deps` stage's `postinstall` doesn't survive
# into this stage (`COPY . .` above brings in the real, ungenerated `src/`
# tree from the build context, not `deps`'s ephemeral one) — regenerating
# here, against the real source tree, is what Next's build and static
# generation pass actually run against.
ARG DATABASE_URL
ENV DATABASE_URL=${DATABASE_URL}
# NEXT_PUBLIC_* is inlined at BUILD time, and .env is in .dockerignore — so
# without this ARG the image had no way to learn the real domain and every
# built page shipped canonical/og:url/sitemap pointing at localhost. There is
# no runtime env var that can fix that afterwards. src/lib/site-url.ts now
# fails the build rather than let it happen silently, which means a
# `docker build` missing this --build-arg stops here instead of producing a
# broken-but-plausible image.
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
RUN npx prisma generate
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# El motor de disponibilidad compara la hora del servidor contra los
# horarios del salón usando hora LOCAL del proceso (ver la nota de alcance
# en src/lib/availability/engine.ts). node:22-alpine no trae /etc/localtime,
# así que sin esto el contenedor corre en UTC: con el salón en UTC-3, el
# corte de "horarios que ya pasaron" descarta las próximas 3 horas de turnos
# del día, y createAppointment rechaza como "pasados" slots que todavía no
# llegaron. tzdata es necesario para que TZ resuelva a algo real.
RUN apk add --no-cache tzdata
ENV TZ=America/Argentina/Buenos_Aires
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# Keep runtime files owned by the unprivileged process. Admin uploads are
# persisted in Vercel Blob rather than written into this directory.
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000
CMD ["node", "server.js"]
